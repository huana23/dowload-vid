"use strict";

const express = require("express");
const path = require("path");
const fs = require("fs");
const { spawn } = require("child_process");
const { execFile } = require("child_process");
const { promisify } = require("util");

const app = express();


// ============================================================
// CẤU HÌNH
// ============================================================

const PORT = process.env.PORT || 3000;

const ROOT_DIR = __dirname;

const PUBLIC_DIR = path.join(
    ROOT_DIR,
    "public"
);

const DOWNLOAD_DIR = path.join(
    ROOT_DIR,
    "downloads"
);

const MUSIC_DIR = path.join(
    ROOT_DIR,
    "music"
);

const execFileAsync = promisify(execFile);


// ============================================================
// CẤU HÌNH FILE NHẠC
// ============================================================

const MUSIC_EXTENSIONS = [
    ".mp3",
    ".wav",
    ".m4a",
    ".aac",
    ".ogg",
    ".flac"
];


// ============================================================
// 10 FOLDER MẶC ĐỊNH
//
// Server sẽ tự tạo nếu chưa tồn tại.
// Sau này bạn có thể thêm folder mới vào music/
// mà không cần sửa server.js.
// ============================================================

const DEFAULT_CATEGORIES = [
    "am-thuc",
    "du-lich",
    "the-thao",
    "tinh-yeu",
    "chill",
    "thien-nhien",
    "cafe",
    "phong-canh",
    "vlog",
    "giai-tri"
];


// ============================================================
// TÊN HIỂN THỊ
//
// Nếu folder mới chưa có tên ở đây,
// server vẫn sử dụng tên folder.
// ============================================================

const CATEGORY_NAMES = {
    "am-thuc": "🍜 Ẩm thực",
    "du-lich": "✈️ Du lịch",
    "the-thao": "⚽ Thể thao",
    "tinh-yeu": "❤️ Tình yêu",
    "chill": "🌙 Chill",
    "thien-nhien": "🌿 Thiên nhiên",
    "cafe": "☕ Cafe",
    "phong-canh": "🏞️ Phong cảnh",
    "vlog": "📹 Vlog",
    "giai-tri": "🎉 Giải trí"
};


// ============================================================
// TẠO THƯ MỤC CƠ BẢN
// ============================================================

function ensureDirectory(directory) {

    if (!fs.existsSync(directory)) {

        fs.mkdirSync(
            directory,
            {
                recursive: true
            }
        );

    }

}


// Tạo các thư mục chính

ensureDirectory(PUBLIC_DIR);
ensureDirectory(DOWNLOAD_DIR);
ensureDirectory(MUSIC_DIR);


// ============================================================
// TẠO 10 FOLDER MẶC ĐỊNH
// ============================================================

for (
    const category of DEFAULT_CATEGORIES
) {

    ensureDirectory(
        path.join(
            MUSIC_DIR,
            category
        )
    );

}


// ============================================================
// KIỂM TRA CATEGORY AN TOÀN
// ============================================================
//
// Không cho phép:
// ../
// ..\
// đường dẫn tuyệt đối
// ký tự path nguy hiểm
//
// Ví dụ hợp lệ:
// am-thuc
// du-lich
// my-music
//
// ============================================================

function isValidCategoryName(category) {

    if (
        typeof category !== "string"
    ) {

        return false;

    }


    return /^[a-zA-Z0-9_-]+$/.test(
        category
    );

}


// ============================================================
// LẤY TẤT CẢ CATEGORY TỪ FOLDER MUSIC
// ============================================================
//
// Đây là phần quan trọng nhất.
//
// Không còn phụ thuộc vào ALLOWED_CATEGORIES.
//
// Bạn chỉ cần:
//
// music/
// ├── am-thuc/
// ├── du-lich/
// └── chu-de-moi/
//
// Server tự nhận chu-de-moi.
// ============================================================

function getCategories() {

    ensureDirectory(MUSIC_DIR);


    const folders = fs
        .readdirSync(
            MUSIC_DIR,
            {
                withFileTypes: true
            }
        )
        .filter(
            (entry) => {

                return (
                    entry.isDirectory() &&
                    isValidCategoryName(
                        entry.name
                    )
                );

            }
        )
        .map(
            (entry) => entry.name
        )
        .sort(
            (a, b) => {

                return a.localeCompare(
                    b,
                    undefined,
                    {
                        numeric: true,
                        sensitivity: "base"
                    }
                );

            }
        );


    return folders;

}


// ============================================================
// LẤY TÊN HIỂN THỊ CATEGORY
// ============================================================

function getCategoryDisplayName(
    category
) {

    if (
        CATEGORY_NAMES[category]
    ) {

        return CATEGORY_NAMES[
            category
        ];

    }


    // Folder mới chưa khai báo tên
    // thì dùng chính tên folder.

    return category;

}


// ============================================================
// LẤY THƯ MỤC NHẠC CỦA CATEGORY
// ============================================================

function getCategoryMusicDir(
    category
) {

    if (
        !isValidCategoryName(
            category
        )
    ) {

        throw new Error(
            "Tên chủ đề không hợp lệ"
        );

    }


    const musicDir =
        path.resolve(
            MUSIC_DIR,
            category
        );


    const musicRoot =
        path.resolve(
            MUSIC_DIR
        );


    // Đảm bảo category không thoát khỏi music/

    if (
        !musicDir.startsWith(
            musicRoot + path.sep
        )
    ) {

        throw new Error(
            "Đường dẫn thư mục nhạc không hợp lệ"
        );

    }


    return musicDir;

}


// ============================================================
// FILE STATE
// ============================================================
//
// Mỗi category có một state riêng:
//
// music-state-am-thuc.json
// music-state-du-lich.json
// ...
//
// ============================================================

function getCategoryStateFile(
    category
) {

    if (
        !isValidCategoryName(
            category
        )
    ) {

        throw new Error(
            "Category không hợp lệ"
        );

    }


    return path.join(
        ROOT_DIR,
        `music-state-${category}.json`
    );

}


// ============================================================
// LẤY FILE NHẠC
// ============================================================

function getMusicFiles(
    category
) {

    const categoryMusicDir =
        getCategoryMusicDir(
            category
        );


    ensureDirectory(
        categoryMusicDir
    );


    const files = fs
        .readdirSync(
            categoryMusicDir,
            {
                withFileTypes: true
            }
        )
        .filter(
            (entry) => {

                if (
                    !entry.isFile()
                ) {

                    return false;

                }


                const extension =
                    path.extname(
                        entry.name
                    ).toLowerCase();


                return MUSIC_EXTENSIONS.includes(
                    extension
                );

            }
        )
        .map(
            (entry) => entry.name
        )
        .sort(
            (a, b) => {

                return a.localeCompare(
                    b,
                    undefined,
                    {
                        numeric: true,
                        sensitivity: "base"
                    }
                );

            }
        );


    return files;

}


// ============================================================
// LẤY NHẠC HIỆN TẠI
// ============================================================

function getCurrentMusic(
    category
) {

    const musicFiles =
        getMusicFiles(
            category
        );


    if (
        musicFiles.length === 0
    ) {

        throw new Error(
            `Không có file nhạc trong music/${category}`
        );

    }


    const stateFile =
        getCategoryStateFile(
            category
        );


    let currentIndex = 0;


    // --------------------------------------------------------
    // ĐỌC STATE
    // --------------------------------------------------------

    if (
        fs.existsSync(
            stateFile
        )
    ) {

        try {

            const state =
                JSON.parse(
                    fs.readFileSync(
                        stateFile,
                        "utf8"
                    )
                );


            const savedIndex =
                Number(
                    state.currentIndex
                );


            if (
                Number.isInteger(
                    savedIndex
                ) &&
                savedIndex >= 0 &&
                savedIndex < musicFiles.length
            ) {

                currentIndex =
                    savedIndex;

            }

        } catch (
            error
        ) {

            console.log(
                `Không đọc được state của ${category}. Reset về bài đầu.`
            );

            currentIndex = 0;

        }

    }


    const selectedFile =
        musicFiles[
            currentIndex
        ];


    return {

        file:
            selectedFile,

        path:
            path.join(
                getCategoryMusicDir(
                    category
                ),
                selectedFile
            ),

        index:
            currentIndex,

        number:
            currentIndex + 1,

        total:
            musicFiles.length,

        category:
            category

    };

}


// ============================================================
// LƯU BÀI TIẾP THEO
// ============================================================

function saveNextMusic(
    category,
    currentIndex,
    totalMusic
) {

    if (
        totalMusic <= 0
    ) {

        return;

    }


    const nextIndex =
        (
            currentIndex + 1
        ) % totalMusic;


    const stateFile =
        getCategoryStateFile(
            category
        );


    fs.writeFileSync(

        stateFile,

        JSON.stringify(
            {
                currentIndex:
                    nextIndex
            },
            null,
            2
        ),

        "utf8"

    );

}


// ============================================================
// XÓA FILE AN TOÀN
// ============================================================

function safeDeleteFile(
    filePath
) {

    try {

        if (
            fs.existsSync(
                filePath
            )
        ) {

            fs.unlinkSync(
                filePath
            );

        }

    } catch (
        error
    ) {

        console.error(
            "Không thể xóa file:",
            filePath,
            error.message
        );

    }

}


// ============================================================
// KIỂM TRA CATEGORY
// ============================================================

function categoryExists(
    category
) {

    if (
        !isValidCategoryName(
            category
        )
    ) {

        return false;

    }


    const categories =
        getCategories();


    return categories.includes(
        category
    );

}


// ============================================================
// EXPRESS
// ============================================================

app.use(
    express.json(
        {
            limit: "1mb"
        }
    )
);


// ============================================================
// PUBLIC
// ============================================================

app.use(
    express.static(
        PUBLIC_DIR
    )
);


// ============================================================
// VIDEO OUTPUT
// ============================================================

app.use(
    "/videos",
    express.static(
        DOWNLOAD_DIR,
        {
            fallthrough: false
        }
    )
);


// ============================================================
// API HEALTH
// ============================================================

app.get(
    "/api/health",
    (req, res) => {

        const categories =
            getCategories();


        res.json({

            success:
                true,

            message:
                "TikSave server đang hoạt động",

            port:
                PORT,

            categories:
                categories,

            categoryCount:
                categories.length

        });

    }
);


// ============================================================
// API CATEGORIES
// ============================================================
//
// Frontend có thể gọi:
//
// GET /api/categories
//
// ============================================================

app.get(
    "/api/categories",
    (req, res) => {

        try {

            const categories =
                getCategories();


            const result =
                categories.map(
                    (category) => {

                        const musicFiles =
                            getMusicFiles(
                                category
                            );


                        return {

                            value:
                                category,

                            name:
                                getCategoryDisplayName(
                                    category
                                ),

                            musicCount:
                                musicFiles.length,

                            folder:
                                `music/${category}`

                        };

                    }
                );


            res.json({

                success:
                    true,

                categories:
                    result

            });

        } catch (
            error
        ) {

            console.error(
                "Lỗi /api/categories:",
                error
            );


            res
                .status(500)
                .json({

                    success:
                        false,

                    message:
                        "Không thể lấy danh sách chủ đề",

                    error:
                        error.message

                });

        }

    }
);


// ============================================================
// API DOWNLOAD
// ============================================================

app.post(
    "/api/download",
    async (req, res) => {

        const {
            url,
            category
        } = req.body;


        // ----------------------------------------------------
        // KIỂM TRA URL
        // ----------------------------------------------------

        if (
            typeof url !== "string" ||
            url.trim() === ""
        ) {

            return res
                .status(400)
                .json({

                    success:
                        false,

                    message:
                        "Vui lòng nhập link TikTok"

                });

        }


        const cleanUrl =
            url.trim();


        // ----------------------------------------------------
        // KIỂM TRA TIKTOK
        // ----------------------------------------------------

        let parsedUrl;

        try {

            parsedUrl =
                new URL(
                    cleanUrl
                );

        } catch (
            error
        ) {

            return res
                .status(400)
                .json({

                    success:
                        false,

                    message:
                        "Link không hợp lệ"

                });

        }


        const hostname =
            parsedUrl.hostname
                .toLowerCase()
                .replace(
                    /^www\./,
                    ""
                );


        if (
            hostname !== "tiktok.com" &&
            !hostname.endsWith(
                ".tiktok.com"
            )
        ) {

            return res
                .status(400)
                .json({

                    success:
                        false,

                    message:
                        "Link phải là TikTok"

                });

        }


        // ----------------------------------------------------
        // KIỂM TRA CATEGORY
        // ----------------------------------------------------

        if (
            typeof category !== "string" ||
            !categoryExists(
                category
            )
        ) {

            return res
                .status(400)
                .json({

                    success:
                        false,

                    message:
                        "Chủ đề không hợp lệ",

                    categories:
                        getCategories()

                });

        }


        // ----------------------------------------------------
        // LẤY DANH SÁCH NHẠC
        // ----------------------------------------------------

        let selectedMusic;


        try {

            selectedMusic =
                getCurrentMusic(
                    category
                );

        } catch (
            error
        ) {

            return res
                .status(400)
                .json({

                    success:
                        false,

                    message:
                        error.message,

                    category:
                        category,

                    folder:
                        `music/${category}`

                });

        }


        // ----------------------------------------------------
        // TẠO ID
        // ----------------------------------------------------

        const id =
            `tiktok_${Date.now()}_${Math.random()
                .toString(36)
                .slice(2, 8)}`;


        const originalFile =
            `${id}_original.mp4`;


        const outputFile =
            `${id}_${category}_with_music.mp4`;


        const originalPath =
            path.join(
                DOWNLOAD_DIR,
                originalFile
            );


        const outputPath =
            path.join(
                DOWNLOAD_DIR,
                outputFile
            );


        console.log("");
        console.log(
            "=============================================="
        );
        console.log(
            "TIKSAVE - BẮT ĐẦU XỬ LÝ"
        );
        console.log(
            "=============================================="
        );

        console.log(
            "URL:",
            cleanUrl
        );

        console.log(
            "Category:",
            category
        );

        console.log(
            "Tên chủ đề:",
            getCategoryDisplayName(
                category
            )
        );

        console.log(
            "Nhạc:",
            selectedMusic.file
        );

        console.log(
            "Bài:",
            `${selectedMusic.number}/${selectedMusic.total}`
        );


        // ====================================================
        // YT-DLP
        // ====================================================

        const ytDlp =
            spawn(
                "yt-dlp",
                [

                    "--no-playlist",

                    "--format",
                    "best[ext=mp4]/best",

                    "--merge-output-format",
                    "mp4",

                    "--force-overwrites",

                    "--no-warnings",

                    "--output",
                    originalPath,

                    cleanUrl

                ],
                {
                    windowsHide:
                        true
                }
            );


        let ytDlpError = "";


        ytDlp.stdout.on(
            "data",
            (data) => {

                console.log(
                    "[yt-dlp]",
                    data
                        .toString()
                        .trim()
                );

            }
        );


        ytDlp.stderr.on(
            "data",
            (data) => {

                const text =
                    data.toString();


                ytDlpError +=
                    text;


                console.log(
                    "[yt-dlp]",
                    text.trim()
                );

            }
        );


        // ====================================================
        // YT-DLP ERROR
        // ====================================================

        ytDlp.on(
            "error",
            (error) => {

                console.error(
                    "Không thể chạy yt-dlp:",
                    error.message
                );


                safeDeleteFile(
                    originalPath
                );


                if (
                    !res.headersSent
                ) {

                    return res
                        .status(500)
                        .json({

                            success:
                                false,

                            message:
                                "Không chạy được yt-dlp",

                            error:
                                error.message

                        });

                }

            }
        );


        // ====================================================
        // YT-DLP CLOSE
        // ====================================================

        ytDlp.on(
            "close",
            async (code) => {

                if (
                    code !== 0
                ) {

                    console.error(
                        "yt-dlp exit code:",
                        code
                    );


                    safeDeleteFile(
                        originalPath
                    );


                    return res
                        .status(500)
                        .json({

                            success:
                                false,

                            message:
                                "Tải video TikTok thất bại",

                            error:
                                ytDlpError.slice(
                                    -2000
                                )

                        });

                }


                // ------------------------------------------------
                // KIỂM TRA FILE GỐC
                // ------------------------------------------------

                if (
                    !fs.existsSync(
                        originalPath
                    )
                ) {

                    return res
                        .status(500)
                        .json({

                            success:
                                false,

                            message:
                                "Không tìm thấy video sau khi tải"

                        });

                }


                // =================================================
                // FFMPEG
                // =================================================

                try {

                    console.log(
                        "Đang chèn nhạc..."
                    );


                    await execFileAsync(

                        "ffmpeg",

                        [

                            "-y",

                            // -------------------------------
                            // VIDEO INPUT
                            // -------------------------------

                            "-i",
                            originalPath,


                            // -------------------------------
                            // MUSIC INPUT
                            // -------------------------------

                            "-stream_loop",
                            "-1",

                            "-i",
                            selectedMusic.path,


                            // -------------------------------
                            // VIDEO STREAM
                            // -------------------------------

                            "-map",
                            "0:v:0",


                            // -------------------------------
                            // AUDIO STREAM
                            // -------------------------------

                            "-map",
                            "1:a:0",


                            // -------------------------------
                            // VIDEO
                            // -------------------------------

                            "-c:v",
                            "copy",


                            // -------------------------------
                            // AUDIO
                            // -------------------------------

                            "-c:a",
                            "aac",

                            "-b:a",
                            "192k",


                            // -------------------------------
                            // DỪNG KHI VIDEO HẾT
                            // -------------------------------

                            "-shortest",


                            // -------------------------------
                            // OUTPUT
                            // -------------------------------

                            outputPath

                        ],

                        {
                            maxBuffer:
                                10 * 1024 * 1024
                        }

                    );


                    // =================================================
                    // KIỂM TRA OUTPUT
                    // =================================================

                    if (
                        !fs.existsSync(
                            outputPath
                        )
                    ) {

                        throw new Error(
                            "FFmpeg không tạo được video"
                        );

                    }


                    const outputStats =
                        fs.statSync(
                            outputPath
                        );


                    if (
                        outputStats.size <= 0
                    ) {

                        throw new Error(
                            "Video đầu ra bị rỗng"
                        );

                    }


                    // =================================================
                    // CHUYỂN SANG BÀI TIẾP THEO
                    // =================================================

                    saveNextMusic(

                        category,

                        selectedMusic.index,

                        selectedMusic.total

                    );


                    // =================================================
                    // XÓA VIDEO GỐC
                    // =================================================

                    safeDeleteFile(
                        originalPath
                    );


                    // =================================================
                    // TRẢ KẾT QUẢ
                    // =================================================

                    const videoUrl =
                        `/videos/${encodeURIComponent(
                            outputFile
                        )}?v=${Date.now()}`;


                    console.log(
                        "=============================================="
                    );

                    console.log(
                        "HOÀN TẤT"
                    );

                    console.log(
                        "Video:",
                        outputFile
                    );

                    console.log(
                        "Nhạc:",
                        selectedMusic.file
                    );

                    console.log(
                        "=============================================="
                    );


                    return res.json({

                        success:
                            true,

                        message:
                            "Tải video và chèn nhạc thành công",

                        videoUrl:
                            videoUrl,

                        fileName:
                            outputFile,

                        category:
                            category,

                        categoryName:
                            getCategoryDisplayName(
                                category
                            ),

                        music:
                            selectedMusic.file,

                        musicNumber:
                            selectedMusic.number,

                        musicTotal:
                            selectedMusic.total

                    });


                } catch (
                    error
                ) {

                    console.error(
                        "FFmpeg error:",
                        error
                    );


                    // Xóa file lỗi
                    safeDeleteFile(
                        originalPath
                    );

                    safeDeleteFile(
                        outputPath
                    );


                    return res
                        .status(500)
                        .json({

                            success:
                                false,

                            message:
                                "Không thể chèn nhạc vào video",

                            error:
                                error.message

                        });

                }

            }
        );

    }
);


// ============================================================
// 404 API
// ============================================================

app.use(
    "/api",
    (req, res) => {

        res
            .status(404)
            .json({

                success:
                    false,

                message:
                    "API không tồn tại",

                path:
                    req.path

            });

    }
);


// ============================================================
// ERROR HANDLER
// ============================================================

app.use(
    (error, req, res, next) => {

        console.error(
            "Server error:",
            error
        );


        if (
            res.headersSent
        ) {

            return next(
                error
            );

        }


        res
            .status(500)
            .json({

                success:
                    false,

                message:
                    "Lỗi máy chủ",

                error:
                    error.message

            });

    }
);


// ============================================================
// START SERVER
// ============================================================

app.listen(
    PORT,
    () => {

        console.log("");
        console.log(
            "=================================================="
        );

        console.log(
            "                 TIKSAVE SERVER"
        );

        console.log(
            "=================================================="
        );

        console.log(
            `Website : http://localhost:${PORT}`
        );

        console.log(
            `Music   : ${MUSIC_DIR}`
        );

        console.log(
            `Videos  : ${DOWNLOAD_DIR}`
        );

        console.log(
            "--------------------------------------------------"
        );

        console.log(
            "Các chủ đề hiện có:"
        );


        const categories =
            getCategories();


        if (
            categories.length === 0
        ) {

            console.log(
                "Chưa có chủ đề."
            );

        } else {

            categories.forEach(
                (category, index) => {

                    const musicCount =
                        getMusicFiles(
                            category
                        ).length;


                    console.log(
                        `${index + 1}. ${getCategoryDisplayName(
                            category
                        )} → ${musicCount} bài`
                    );

                }
            );

        }


        console.log(
            "=================================================="
        );

    }
);