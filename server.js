const express = require("express");

const {
    spawn,
    execFile,
} = require("child_process");

const {
    promisify,
} = require("util");

const path = require("path");
const fs = require("fs");

const app = express();

const PORT = 3000;

const execFileAsync =
    promisify(execFile);

/*
THƯ MỤC
--------------------------------------------------------------------------
*/

const DOWNLOAD_DIR =
    path.join(
        __dirname,
        "downloads"
    );

const MUSIC_DIR =
    path.join(
        __dirname,
        "music"
    );

/*
DANH SÁCH CHỦ ĐỀ
--------------------------------------------------------------------------
*/

const ALLOWED_CATEGORIES = [
    "am-thuc",
    "du-lich",
    "the-thao",
    "tinh-yeu",
    "chill",
    "thien-nhien",
    "cafe",
    "phong-canh",
    "vlog",
    "giai-tri",
];

/*
TẠO THƯ MỤC
--------------------------------------------------------------------------
*/

if (
    !fs.existsSync(
        DOWNLOAD_DIR
    )
) {
    fs.mkdirSync(
        DOWNLOAD_DIR,
        {
            recursive: true,
        }
    );
}

if (
    !fs.existsSync(
        MUSIC_DIR
    )
) {
    fs.mkdirSync(
        MUSIC_DIR,
        {
            recursive: true,
        }
    );
}

/*
TẠO THƯ MỤC NHẠC TỪNG CHỦ ĐỀ
--------------------------------------------------------------------------
*/

ALLOWED_CATEGORIES.forEach(
    (category) => {

        const categoryMusicDir =
            path.join(
                MUSIC_DIR,
                category
            );

        if (
            !fs.existsSync(
                categoryMusicDir
            )
        ) {
            fs.mkdirSync(
                categoryMusicDir,
                {
                    recursive: true,
                }
            );
        }

    }
);

/*
LẤY THƯ MỤC NHẠC
--------------------------------------------------------------------------
*/

function getCategoryMusicDir(
    category
) {

    return path.join(
        MUSIC_DIR,
        category
    );

}

/*
FILE LƯU THỨ TỰ NHẠC
--------------------------------------------------------------------------
*/

function getCategoryStateFile(
    category
) {ƒ

    return path.join(
        __dirname,
        `music-state-${category}.json`
    );

}

/*
LẤY DANH SÁCH NHẠC
--------------------------------------------------------------------------
*/

function getMusicFiles(
    category
) {

    const categoryMusicDir =
        getCategoryMusicDir(
            category
        );

    const files =
        fs
            .readdirSync(
                categoryMusicDir
            )
            .filter(
                (file) => {

                    return /\.(mp3|wav|m4a|aac)$/i.test(
                        file
                    );

                }
            )
            .sort(
                (a, b) => {

                    return a.localeCompare(
                        b,
                        undefined,
                        {
                            numeric: true,

                            sensitivity:
                                "base",
                        }
                    );

                }
            );

    console.log(
        `Danh sách nhạc ${category}:`,
        files
    );
    return files;

}

/*
LẤY BÀI NHẠC HIỆN TẠI
--------------------------------------------------------------------------
*/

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
            `Không tìm thấy nhạc trong thư mục music/${category}`
        );

    }

    const stateFile =
        getCategoryStateFile(
            category
        );

    let currentIndex = 0;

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

            currentIndex =
                Number(
                    state.currentIndex
                );

            if (
                Number.isNaN(
                    currentIndex
                )
            ) {

                currentIndex = 0;

            }

        } catch (
        error
        ) {

            currentIndex = 0;

        }

    }

    if (
        currentIndex < 0 ||
        currentIndex >=
        musicFiles.length
    ) {

        currentIndex = 0;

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
            category,

    };

}

/*
LƯU BÀI NHẠC TIẾP THEO
--------------------------------------------------------------------------
*/

function saveNextMusic(
    category,
    currentIndex,
    totalMusic
) {

    const nextIndex =
        (
            currentIndex + 1
        ) %
        totalMusic;

    const stateFile =
        getCategoryStateFile(
            category
        );

    fs.writeFileSync(

        stateFile,

        JSON.stringify(
            {
                currentIndex:
                    nextIndex,
            },
            null,
            2
        )

    );

}

/*
EXPRESS
--------------------------------------------------------------------------
*/

app.use(
    express.json()
);

app.use(
    express.static(
        path.join(
            __dirname,
            "public"
        )
    )
);

app.use(
    "/videos",

    express.static(
        DOWNLOAD_DIR
    )
);

/*
KIỂM TRA SERVER
--------------------------------------------------------------------------
*/

app.get(
    "/api/health",

    (
        req,
        res
    ) => {

        res.json({

            success:
                true,

            message:
                "Server đang hoạt động",

            categories:
                ALLOWED_CATEGORIES,

        });

    }
);

/*
TẢI VIDEO VÀ CHÈN NHẠC
--------------------------------------------------------------------------
*/

app.post(
    "/api/download",

    (
        req,
        res
    ) => {

        const {
            url,
            category,
        } = req.body;

        /*
        |--------------------------------------------------------------------------
        | KIỂM TRA LINK
        |--------------------------------------------------------------------------
        */

        if (
            !url
        ) {

            return res
                .status(400)
                .json({

                    success:
                        false,

                    message:
                        "Vui lòng nhập link TikTok",

                });

        }

        if (
            !url.includes(
                "tiktok.com"
            )
        ) {

            return res
                .status(400)
                .json({

                    success:
                        false,

                    message:
                        "Link không phải TikTok",

                });

        }

        /*
        |--------------------------------------------------------------------------
        | KIỂM TRA CHỦ ĐỀ
        |--------------------------------------------------------------------------
        */

        if (
            !ALLOWED_CATEGORIES.includes(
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

                });

        }

        /*
        |--------------------------------------------------------------------------
        | TẠO TÊN FILE
        |--------------------------------------------------------------------------
        */

        const id =
            "tiktok_" +
            Date.now();

        const originalPath =
            path.join(

                DOWNLOAD_DIR,

                id +
                "_original.mp4"

            );

        const outputFile =
            id +
            "_" +
            category +
            "_with_music.mp4";

        const outputPath =
            path.join(

                DOWNLOAD_DIR,

                outputFile

            );

        console.log(
            "\n================================"
        );

        console.log(
            "Bắt đầu tải video TikTok"
        );

        console.log(
            "Chủ đề:",
            category
        );

        console.log(
            "Link:",
            url
        );

        /*
        |--------------------------------------------------------------------------
        | TẢI VIDEO BẰNG YT-DLP
        |--------------------------------------------------------------------------
        */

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

                    "-o",

                    originalPath,

                    url,

                ]

            );

        let errorText = "";

        ytDlp.stdout.on(

            "data",

            (
                data
            ) => {

                console.log(
                    data.toString()
                );

            }

        );

        ytDlp.stderr.on(

            "data",

            (
                data
            ) => {

                const text =
                    data.toString();

                errorText +=
                    text;

                console.log(
                    text
                );

            }

        );

        /*
        |--------------------------------------------------------------------------
        | LỖI YT-DLP
        |--------------------------------------------------------------------------
        */

        ytDlp.on(

            "error",

            (
                error
            ) => {

                console.error(
                    "Lỗi yt-dlp:",
                    error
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
                                error.message,

                        });

                }

            }

        );

        /*
        |--------------------------------------------------------------------------
        | SAU KHI TẢI VIDEO
        |--------------------------------------------------------------------------
        */

        ytDlp.on(

            "close",

            async (
                code
            ) => {

                if (
                    code !== 0
                ) {

                    return res
                        .status(500)
                        .json({

                            success:
                                false,

                            message:
                                "Tải video TikTok thất bại",

                            error:
                                errorText.slice(
                                    -1500
                                ),

                        });

                }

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
                                "Không tìm thấy video sau khi tải",

                        });

                }

                try {

                    /*
                    |--------------------------------------------------------------------------
                    | CHỌN NHẠC THEO CHỦ ĐỀ
                    |--------------------------------------------------------------------------
                    */

                    const selectedMusic =
                        getCurrentMusic(
                            category
                        );

                    console.log(

                        "Đang dùng nhạc " +

                        selectedMusic.number +

                        "/" +

                        selectedMusic.total +

                        " của chủ đề " +

                        category +

                        ": " +

                        selectedMusic.file

                    );

                    /*
                    |--------------------------------------------------------------------------
                    | CHÈN NHẠC
                    |--------------------------------------------------------------------------
                    */

                    console.log(
                        "Đang chèn nhạc..."
                    );

                    await execFileAsync(

                        "ffmpeg",

                        [

                            "-y",

                            "-i",

                            originalPath,

                            "-stream_loop",

                            "-1",

                            "-i",

                            selectedMusic.path,

                            /*
                            Chỉ lấy hình TikTok
                            */

                            "-map",

                            "0:v:0",

                            /*
                            Chỉ lấy nhạc mới
                            */

                            "-map",

                            "1:a:0",

                            /*
                            Giữ nguyên chất lượng video
                            */

                            "-c:v",

                            "copy",

                            /*
                            Chuyển nhạc sang AAC
                            */

                            "-c:a",

                            "aac",

                            "-b:a",

                            "192k",

                            /*
                            Video kết thúc thì nhạc dừng
                            */

                            "-shortest",

                            outputPath,

                        ]

                    );

                    /*
                    |--------------------------------------------------------------------------
                    | KIỂM TRA FILE
                    |--------------------------------------------------------------------------
                    */

                    if (
                        !fs.existsSync(
                            outputPath
                        )
                    ) {

                        throw new Error(
                            "FFmpeg không tạo video"
                        );

                    }

                    const outputSize =
                        fs.statSync(
                            outputPath
                        ).size;

                    if (
                        outputSize <= 0
                    ) {

                        throw new Error(
                            "Video tạo ra bị rỗng"
                        );

                    }

                    /*
                    |--------------------------------------------------------------------------
                    | CHUYỂN SANG BÀI TIẾP THEO
                    |--------------------------------------------------------------------------
                    */

                    saveNextMusic(

                        category,

                        selectedMusic.index,

                        selectedMusic.total

                    );

                    console.log(
                        "Đã chèn nhạc thành công"
                    );

                    /*
                    |--------------------------------------------------------------------------
                    | XÓA VIDEO GỐC
                    |--------------------------------------------------------------------------
                    */

                    if (
                        fs.existsSync(
                            originalPath
                        )
                    ) {

                        fs.unlinkSync(
                            originalPath
                        );

                    }

                    /*
                    |--------------------------------------------------------------------------
                    | TRẢ KẾT QUẢ
                    |--------------------------------------------------------------------------
                    */

                    return res.json({

                        success:
                            true,

                        message:
                            "Tải video và chèn nhạc thành công",

                        videoUrl:

                            "/videos/" +

                            outputFile +

                            "?v=" +

                            Date.now(),

                        fileName:
                            outputFile,

                        category:
                            category,

                        music:
                            selectedMusic.file,

                        musicNumber:
                            selectedMusic.number,

                    });

                } catch (
                error
                ) {

                    console.error(
                        "Lỗi xử lý video:",
                        error
                    );

                    return res
                        .status(500)
                        .json({

                            success:
                                false,

                            message:
                                "Không thể chèn nhạc",

                            error:
                                error.message,

                        });

                }

            }

        );

    }

);

/*
CHẠY SERVER
--------------------------------------------------------------------------
*/

app.listen(

    PORT,

    () => {

        console.log(
            "================================"
        );

        console.log(
            "Website: http://localhost:" +
            PORT
        );

        console.log(
            "Video:",
            DOWNLOAD_DIR
        );

        console.log(
            "Nhạc:",
            MUSIC_DIR
        );

        console.log(
            "Chủ đề:",
            ALLOWED_CATEGORIES
        );

        console.log(
            "================================"
        );

    }

);