// pro站全功能通道（pro.tanaiyun.cn 开放接口 · tan- 密钥 · 站内计费 · 参考图/首尾帧全支持）
// 字段：apiKey（tan- 开头，/apikeys 页登录后创建）、baseUrl、project（项目编号，密钥页/画布可见）
const version = "1.0.0";
const rules = [
  { type: "input", field: "apiKey", title: "API Key（tan- 开头，/apikeys 页创建）", value: "", props: { type: "password", showPassword: true, autocomplete: "off" } },
  { type: "input", field: "baseUrl", title: "站点地址", value: "https://pro.tanaiyun.cn", props: { placeholder: "https://pro.tanaiyun.cn" } },
  { type: "input", field: "project", title: "项目编号（密钥页或画布地址栏可见）", value: "", props: { placeholder: "如 0c5294b1-…" } },
] as const;

type MediaTaskData = { kind: "media"; mediaType: "video" | "image"; taskId: string; model: string; baseUrlHash: string; deadline: number };
type FileRef = { path: string; mimeType: string };
const userCache = new Map<string, string>();

function base(this: any) { return String(this.config.baseUrl || "https://pro.tanaiyun.cn").trim().replace(/\/+$/, ""); }
function mediaUrl(input: any): string {
  if (input.type === "url") return input.url;
  const data = typeof input.data === "string" ? input.data : Buffer.from(input.data).toString("base64");
  return data.startsWith("data:") ? data : `data:${input.mimeType};base64,${data}`;
}
function wait(signal: AbortSignal, ms: number) { return new Promise<void>((resolve, reject) => { const t = setTimeout(resolve, ms); signal.addEventListener("abort", () => { clearTimeout(t); reject(signal.reason); }, { once: true }); }); }
function errText(data: any) { if (!data) return ""; if (typeof data.error === "string") return data.error; if (data.error?.message) return data.error.message; return data.message || ""; }

async function api(this: any, path: string, body: unknown, apiKey: string, signal: AbortSignal, method = "POST") {
  const resp = await this.tool.fetch(`${base.call(this)}${path}`, { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` }, body: JSON.stringify(body), signal });
  const data: any = await resp.json().catch(() => ({}));
  if (!resp.ok) throw Object.assign(new Error(`${resp.status} ${errText(data) || data?.error?.code || "请求失败"}`), { code: "MEDIA_TASK_FAILED" });
  return data;
}

async function userId(this: any, apiKey: string, signal: AbortSignal): Promise<string> {
  const b = base.call(this);
  const cached = userCache.get(b + apiKey.slice(-8));
  if (cached) return cached;
  const me = await api.call(this, "/v1/me", {}, apiKey, signal, "GET");
  if (!me?.userId) throw Object.assign(new Error("密钥身份解析失败"), { code: "MEDIA_TASK_FAILED" });
  userCache.set(b + apiKey.slice(-8), me.userId);
  return me.userId;
}

async function upload(this: any, url: string, apiKey: string, project: string, signal: AbortSignal): Promise<FileRef> {
  const f = await api.call(this, "/v1/files", { project, url }, apiKey, signal);
  if (!f?.path || !f?.mimeType) throw Object.assign(new Error("素材上传失败：未返回文件路径"), { code: "MEDIA_TASK_FAILED" });
  return { path: f.path, mimeType: f.mimeType };
}
async function uploadAll(this: any, inputs: any[], apiKey: string, project: string, signal: AbortSignal): Promise<FileRef[]> {
  const out: FileRef[] = [];
  for (const input of inputs ?? []) out.push(await upload.call(this, mediaUrl(input), apiKey, project, signal));
  return out;
}

async function downloadBytes(this: any, url: string, signal: AbortSignal): Promise<string> {
  const resp = await this.tool.fetch(url, { signal });
  if (!resp.ok) throw Object.assign(new Error(`下载成片失败：HTTP ${resp.status}`), { code: "MEDIA_TASK_FAILED" });
  const buf = Buffer.from(await resp.arrayBuffer());
  if (buf.length < 500) throw Object.assign(new Error("下载成片失败：文件过小"), { code: "MEDIA_TASK_FAILED" });
  return buf.toString("base64");
}

function filesOf(task: any): FileRef[] {
  const r = task?.result ?? task;
  const arr = Array.isArray(r) ? r : Array.isArray(r?.files) ? r.files : Array.isArray(r?.data) ? r.data : [];
  return arr.filter((x: any) => x?.path && x?.mimeType);
}

const definition: any = {
  id: "proStation",
  label: "pro站通道（站内计费·参考图全支持）",
  kind: "media",
  icon: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCIgdmlld0JveD0iMCAwIDQwIDQwIj48cmVjdCB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHJ4PSIxMCIgZmlsbD0iIzFGMjM0MCIvPjxwYXRoIGQ9Ik0xMiAxNGgxNnYxMkgxMnoiIGZpbGw9IiM0RUM1OUQiLz48Y2lyY2xlIGN4PSIyMCIgY3k9IjIwIiByPSI1IiBmaWxsPSIjZmZmIi8+PC9zdmc+",
  models: [
    {
      "id": "gpt-image-2.6",
      "label": "GPT Image 2.6 · 3 Credits/request",
      "type": "image",
      "mode": [
        "text",
        "singleImage",
        "multiReference"
      ]
    },
    {
      "id": "lumen-h3-mood-film",
      "label": "H3·氛围短片 · 30 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:9",
          "videoReference:3",
          "audioReference:3"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            5,
            10,
            15
          ],
          "resolution": [
            "768P"
          ]
        }
      ]
    },
    {
      "id": "lumen-h3-martial-arts",
      "label": "H3·武打动作 · 30 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:9",
          "videoReference:3",
          "audioReference:3"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            8
          ],
          "resolution": [
            "768P"
          ]
        }
      ]
    },
    {
      "id": "lumen-h3-first-last-frame",
      "label": "H3·首尾过渡 · 30 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "startFrameOptional"
      ],
      "durationResolutionMap": [
        {
          "duration": [
            5
          ],
          "resolution": [
            "768P"
          ]
        }
      ]
    },
    {
      "id": "lumen-h3-reference",
      "label": "H3·贴合参考图 · 30 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:9",
          "videoReference:3",
          "audioReference:3"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            8
          ],
          "resolution": [
            "768P"
          ]
        }
      ]
    },
    {
      "id": "lumen-h3-30s-stitch",
      "label": "H3·30 秒长片 · 30 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:9",
          "videoReference:3",
          "audioReference:3"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            30
          ],
          "resolution": [
            "768P"
          ]
        }
      ]
    },
    {
      "id": "lumen-h3-lipsync",
      "label": "H3·口型同步 · 30 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:1",
          "audioReference:1"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            5
          ],
          "resolution": [
            "768P"
          ]
        }
      ]
    },
    {
      "id": "lumen-h3-upscale",
      "label": "H3·视频超分·高精重绘 · 30 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "videoReference:1"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            5
          ],
          "resolution": [
            "768P"
          ]
        }
      ]
    },
    {
      "id": "lumen-h3-upscale-fast",
      "label": "H3·视频超分·极速保真 · 30 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "videoReference:1"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            5
          ],
          "resolution": [
            "768P"
          ]
        }
      ]
    },
    {
      "id": "maia-seedance-2.0-special",
      "label": "Seedance 2.0·720P 特价 · 225 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "multiReference",
        [
          "imageReference:9"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15
          ],
          "resolution": [
            "720p"
          ]
        }
      ]
    },
    {
      "id": "aldebaran-seedance-2.5-flash-480p",
      "label": "Seedance 2.5 Flash·480P 即梦满参按秒 · 35 Credits/秒",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        "startFrameOptional",
        [
          "imageReference:10",
          "videoReference:5",
          "audioReference:5"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            20,
            21,
            22,
            23,
            24,
            25,
            26,
            27,
            28,
            29,
            30
          ],
          "resolution": [
            "480p"
          ]
        }
      ]
    },
    {
      "id": "cygnus-happywan-720p",
      "label": "HappyWan·720P 低价15 秒按条 · 210 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        "startFrameOptional",
        [
          "imageReference:50",
          "videoReference:6",
          "audioReference:10"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            3,
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15
          ],
          "resolution": [
            "720p"
          ]
        }
      ]
    },
    {
      "id": "capella-seedance-2.5-flash-tj",
      "label": "Seedance 2.5 Flash·720P 极速特价 · 630 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "multiReference",
        [
          "imageReference:10",
          "audioReference:5"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            20,
            21,
            22,
            23,
            24,
            25,
            26,
            27,
            28,
            29,
            30
          ],
          "resolution": [
            "720p"
          ]
        }
      ]
    },
    {
      "id": "capella-seedance-2.5-full",
      "label": "Seedance 2.5·满血满参考稳定长期 · 900 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "multiReference",
        [
          "imageReference:30",
          "videoReference:10",
          "audioReference:10"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            20,
            21,
            22,
            23,
            24,
            25,
            26,
            27,
            28,
            29,
            30
          ],
          "resolution": [
            "720p"
          ]
        }
      ]
    },
    {
      "id": "rigel-gpt-image-2.6-sunburst",
      "label": "GPT Image 2.6 Sunburst · 3 Credits/request",
      "type": "image",
      "mode": [
        "text",
        "singleImage"
      ]
    },
    {
      "id": "rigel-gpt-image-2.6-flare",
      "label": "GPT Image 2.6 Flare · 3 Credits/request",
      "type": "image",
      "mode": [
        "text",
        "singleImage"
      ]
    },
    {
      "id": "rigel-gpt-image-2.5",
      "label": "GPT Image 2.5 · 3 Credits/request",
      "type": "image",
      "mode": [
        "text",
        "singleImage"
      ]
    },
    {
      "id": "rigel-gpt-image-2",
      "label": "GPT Image 2 · 3 Credits/request",
      "type": "image",
      "mode": [
        "text",
        "singleImage"
      ]
    },
    {
      "id": "lyra-gemini-3.1-flash-image",
      "label": "Gemini 3.1 Flash Image · 3 Credits/request",
      "type": "image",
      "mode": [
        "text",
        "singleImage"
      ]
    },
    {
      "id": "lyra-gemini-3-pro-image",
      "label": "Gemini 3 Pro Image · 5 Credits/request",
      "type": "image",
      "mode": [
        "text",
        "singleImage"
      ]
    },
    {
      "id": "lyra-seedream-5.5",
      "label": "Seedream 5.5 · 5 Credits/request",
      "type": "image",
      "mode": [
        "text",
        "singleImage"
      ]
    },
    {
      "id": "lyra-seedream-5-pro",
      "label": "Seedream 5.0 Pro · 5 Credits/request",
      "type": "image",
      "mode": [
        "text",
        "singleImage"
      ]
    },
    {
      "id": "lyra-nano-banana-3",
      "label": "Nano Banana 3 · 3 Credits/request",
      "type": "image",
      "mode": [
        "text",
        "singleImage"
      ]
    },
    {
      "id": "alpheratz-muse-image-2.0",
      "label": "Muse Image 2.0 · 3 Credits/request",
      "type": "image",
      "mode": [
        "text",
        "singleImage"
      ]
    },
    {
      "id": "alpheratz-happywan-480p",
      "label": "HappyWan·480P 残秒 · 75 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        "startFrameOptional",
        [
          "imageReference:50",
          "videoReference:10",
          "audioReference:10"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            2,
            3,
            4,
            5,
            6,
            7,
            8,
            9,
            10
          ],
          "resolution": [
            "480p"
          ]
        }
      ]
    },
    {
      "id": "alpheratz-wan-3-480p",
      "label": "Wan 3.0·480P 残秒 · 75 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        "startFrameOptional",
        [
          "imageReference:10",
          "videoReference:5",
          "audioReference:5"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            2,
            3,
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13
          ],
          "resolution": [
            "480p"
          ]
        }
      ]
    },
    {
      "id": "achernar-z-image-turbo",
      "label": "Z-Image Turbo · 3 Credits/request",
      "type": "image",
      "mode": [
        "text"
      ]
    },
    {
      "id": "achernar-nano-banana-3",
      "label": "Nano Banana 3 · 11 Credits/request",
      "type": "image",
      "mode": [
        "text",
        "singleImage"
      ]
    },
    {
      "id": "achernar-seedream-5.0-pro",
      "label": "Seedream 5.0 Pro · 8 Credits/request",
      "type": "image",
      "mode": [
        "text",
        "singleImage"
      ]
    },
    {
      "id": "achernar-seedream-5.5",
      "label": "Seedream 5.5 · 9 Credits/request",
      "type": "image",
      "mode": [
        "text",
        "singleImage"
      ]
    },
    {
      "id": "achernar-mango-v3-pro",
      "label": "Mango 3 Pro · 8 Credits/request",
      "type": "image",
      "mode": [
        "text",
        "singleImage"
      ]
    },
    {
      "id": "achernar-mango-4",
      "label": "Mango 4 · 6 Credits/request",
      "type": "image",
      "mode": [
        "text",
        "singleImage"
      ]
    },
    {
      "id": "alpheratz-nano-banana-3",
      "label": "Nano Banana 3 · 3 Credits/request",
      "type": "image",
      "mode": [
        "text",
        "singleImage"
      ]
    },
    {
      "id": "castor-midjourney-v7",
      "label": "Midjourney V7 · 15 Credits/request",
      "type": "image",
      "mode": [
        "text",
        "singleImage"
      ]
    },
    {
      "id": "aldebaran-seedance-2.0-full",
      "label": "Seedance 2.0·480P/720P 即梦官链 · 35 Credits/秒",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:9",
          "videoReference:3",
          "audioReference:3"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15
          ],
          "resolution": [
            "480p",
            "720p"
          ]
        }
      ]
    },
    {
      "id": "antares-happywan",
      "label": "HappyWan·按秒 官方折扣兜底 · 53 Credits/秒",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:50",
          "videoReference:10",
          "audioReference:10"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            2,
            3,
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            20,
            21,
            22,
            23,
            24,
            25,
            26,
            27,
            28,
            29,
            30,
            31,
            32,
            33,
            34,
            35,
            36,
            37,
            38,
            39,
            40,
            41,
            42,
            43,
            44,
            45
          ],
          "resolution": [
            "480p",
            "720p",
            "1080p"
          ]
        }
      ]
    },
    {
      "id": "atria-seedance-2.6-full",
      "label": "Seedance 2.6·720P/1080P/2K/4K 满血 · 1650 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:30",
          "videoReference:10",
          "audioReference:10"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            20,
            21,
            22,
            23,
            24,
            25,
            26,
            27,
            28,
            29,
            30
          ],
          "resolution": [
            "720p",
            "1080p",
            "2k",
            "4k"
          ]
        }
      ]
    },
    {
      "id": "capella-seedance-2.5-hf",
      "label": "Seedance 2.5·原生过人脸 · 1710 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:30",
          "audioReference:10"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            20,
            21,
            22,
            23,
            24,
            25,
            26,
            27,
            28,
            29,
            30
          ],
          "resolution": [
            "480p",
            "720p"
          ]
        }
      ]
    },
    {
      "id": "caph-seedance-2.0-mini",
      "label": "Seedance 2.0 Mini·480P 全参特价不限量 · 45 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:9",
          "videoReference:3",
          "audioReference:3"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15
          ],
          "resolution": [
            "480p"
          ]
        }
      ]
    },
    {
      "id": "lumen-wan-animate",
      "label": "Animate·动作迁移 · 30 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:1",
          "videoReference:1"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            5
          ],
          "resolution": [
            "720p"
          ]
        }
      ]
    },
    {
      "id": "maia-happywan-prime",
      "label": "HappyWan Prime·480P/720P/1080P · 765 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:50",
          "videoReference:10",
          "audioReference:10"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            2,
            3,
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            20,
            21,
            22,
            23,
            24,
            25,
            26,
            27,
            28,
            29,
            30,
            31,
            32,
            33,
            34,
            35,
            36,
            37,
            38,
            39,
            40,
            41,
            42,
            43,
            44,
            45
          ],
          "resolution": [
            "480p",
            "720p",
            "1080p"
          ]
        }
      ]
    },
    {
      "id": "sirius-seedance-2.0-fast",
      "label": "Seedance 2.0 Fast 特价打完凌晨恢复 · 90 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:9",
          "videoReference:3",
          "audioReference:3"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15
          ],
          "resolution": [
            "720p"
          ]
        }
      ]
    },
    {
      "id": "sirius-seedance-2.0-mini",
      "label": "Seedance 2.0 Mini 特价打完凌晨恢复 · 60 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:9",
          "videoReference:3",
          "audioReference:3"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15
          ],
          "resolution": [
            "720p"
          ]
        }
      ]
    },
    {
      "id": "maia-kling-4.5-1080p",
      "label": "Kling 4.5·1080P 可灵 · 885 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:2"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            3,
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            20,
            21,
            22,
            23,
            24,
            25,
            26,
            27,
            28,
            29,
            30,
            31,
            32,
            33,
            34,
            35,
            36,
            37,
            38,
            39,
            40,
            41,
            42,
            43,
            44,
            45
          ],
          "resolution": [
            "1080p"
          ]
        }
      ]
    },
    {
      "id": "aldebaran-muse-2.0",
      "label": "Muse Video 2.0 按秒 · 21 Credits/秒",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:20",
          "videoReference:5",
          "audioReference:5"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            20,
            21,
            22,
            23,
            24,
            25,
            26,
            27,
            28,
            29,
            30
          ],
          "resolution": [
            "720p"
          ]
        }
      ]
    },
    {
      "id": "aldebaran-seedance-2.6-flash-720p",
      "label": "Seedance 2.6 Flash·720P 即梦满参按次 · 570 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:10",
          "videoReference:5",
          "audioReference:5"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            20,
            21,
            22,
            23,
            24,
            25,
            26,
            27,
            28,
            29,
            30
          ],
          "resolution": [
            "720p"
          ]
        }
      ]
    },
    {
      "id": "procyon-happywan",
      "label": "HappyWan·480P/720P 限时特价冲冲冲 · 450 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:50",
          "videoReference:10",
          "audioReference:10"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            20,
            21,
            22,
            23,
            24,
            25,
            26,
            27,
            28,
            29,
            30,
            31,
            32,
            33,
            34,
            35,
            36,
            37,
            38,
            39,
            40
          ],
          "resolution": [
            "480p",
            "720p"
          ]
        }
      ]
    },
    {
      "id": "procyon-magi-2",
      "label": "MAGI-2·1080P 限时特价冲冲冲 · 450 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:10",
          "videoReference:5",
          "audioReference:5"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            20,
            21,
            22,
            23,
            24,
            25,
            26,
            27,
            28
          ],
          "resolution": [
            "1080p"
          ]
        }
      ]
    },
    {
      "id": "procyon-seedance-2.5-full",
      "label": "Seedance 2.5·满血满参 · 1425 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:30",
          "videoReference:10",
          "audioReference:10"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            20,
            21,
            22,
            23,
            24,
            25,
            26,
            27,
            28,
            29,
            30
          ],
          "resolution": [
            "720p",
            "1080p",
            "2k",
            "4k"
          ]
        }
      ]
    },
    {
      "id": "procyon-seedance-2.6-full",
      "label": "Seedance 2.6·满血全分辨 · 1650 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:30",
          "videoReference:10",
          "audioReference:10"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            20,
            21,
            22,
            23,
            24,
            25,
            26,
            27,
            28,
            29,
            30
          ],
          "resolution": [
            "720p",
            "1080p",
            "2k",
            "4k"
          ]
        }
      ]
    },
    {
      "id": "orion-happywan-prime-qs",
      "label": "HappyWan Prime·480P/720P/1080P 按秒特价 · 57 Credits/秒",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:50",
          "audioReference:10"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            2,
            3,
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            20,
            21,
            22,
            23,
            24,
            25,
            26,
            27,
            28,
            29,
            30,
            31,
            32,
            33,
            34,
            35,
            36,
            37,
            38,
            39,
            40,
            41,
            42,
            43,
            44,
            45
          ],
          "resolution": [
            "480p",
            "720p",
            "1080p"
          ]
        }
      ]
    },
    {
      "id": "orion-minimax-h3-me",
      "label": "MiniMax H3·480P/768P 按秒 · 12 Credits/秒",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:9",
          "audioReference:3"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15
          ],
          "resolution": [
            "480p",
            "768p"
          ]
        }
      ]
    },
    {
      "id": "maia-seedance-2.6-line1-full",
      "label": "Seedance 2.6·720P/1080P/2K/4K 满血满参不稳定 · 1785 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:30",
          "videoReference:10",
          "audioReference:10"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            20,
            21,
            22,
            23,
            24,
            25,
            26,
            27,
            28,
            29,
            30
          ],
          "resolution": [
            "720p",
            "1080p",
            "2k",
            "4k"
          ]
        }
      ]
    },
    {
      "id": "pavo-seedance-2.5-steady",
      "label": "Seedance 2.5·720P 满血满参巨稳不烧心 · 945 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:30",
          "videoReference:10",
          "audioReference:10"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            20,
            21,
            22,
            23,
            24,
            25,
            26,
            27,
            28,
            29,
            30
          ],
          "resolution": [
            "720p"
          ]
        }
      ]
    },
    {
      "id": "pavo-kling-4.5-1080p",
      "label": "Kling 4.5·1080P 可灵 · 975 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference"
      ],
      "durationResolutionMap": [
        {
          "duration": [
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            20,
            21,
            22,
            23,
            24,
            25,
            26,
            27,
            28,
            29,
            30,
            31,
            32,
            33,
            34,
            35,
            36,
            37,
            38,
            39,
            40,
            41,
            42,
            43,
            44,
            45
          ],
          "resolution": [
            "1080p"
          ]
        }
      ]
    },
    {
      "id": "maia-seedance-2.5-line6",
      "label": "Seedance 2.5·480P/720P/1080P 特价满血速度快 · 885 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:30",
          "videoReference:10",
          "audioReference:10"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            20,
            21,
            22,
            23,
            24,
            25,
            26,
            27,
            28,
            29,
            30
          ],
          "resolution": [
            "480p",
            "720p",
            "1080p"
          ]
        }
      ]
    },
    {
      "id": "maia-kling-4.5-reference-480p",
      "label": "Kling 4.5·480P 全能参考 · 480 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:10"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            3,
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            20,
            21,
            22,
            23,
            24,
            25,
            26,
            27,
            28,
            29,
            30,
            31,
            32,
            33,
            34,
            35,
            36,
            37,
            38,
            39,
            40,
            41,
            42,
            43,
            44,
            45
          ],
          "resolution": [
            "480p"
          ]
        }
      ]
    },
    {
      "id": "acrux-seedance-2.6-flash-deal",
      "label": "Seedance 2.6 Flash·720P/1080P 特价 · 750 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:10",
          "videoReference:5",
          "audioReference:5"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            20,
            21,
            22,
            23,
            24,
            25,
            26,
            27,
            28,
            29,
            30
          ],
          "resolution": [
            "480p",
            "720p",
            "1080p"
          ]
        }
      ]
    },
    {
      "id": "jm-seedance-2-5-720p",
      "label": "Seedance 2.5·720P（聚合站上游） · 990 Credits/request",
      "type": "video",
      "mode": [
        "text"
      ],
      "durationResolutionMap": [
        {
          "duration": [
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15
          ],
          "resolution": [
            "720p"
          ]
        }
      ]
    },
    {
      "id": "acrux-happywan",
      "label": "HappyWan·480P/720P/1080P 稳定原生 · 66 Credits/秒",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:50",
          "videoReference:10",
          "audioReference:10"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            20,
            21,
            22,
            23,
            24,
            25,
            26,
            27,
            28,
            29,
            30,
            31,
            32,
            33,
            34,
            35,
            36,
            37,
            38,
            39,
            40,
            41,
            42,
            43,
            44,
            45
          ],
          "resolution": [
            "480p",
            "720p",
            "1080p"
          ]
        }
      ]
    },
    {
      "id": "pavo-pixverse-v7",
      "label": "PixVerse V7·720P · 1050 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:30",
          "videoReference:5",
          "audioReference:5"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            3,
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            20,
            21,
            22,
            23,
            24,
            25,
            26,
            27,
            28,
            29,
            30,
            31,
            32,
            33,
            34,
            35,
            36,
            37,
            38,
            39,
            40,
            41,
            42,
            43,
            44,
            45,
            46,
            47,
            48,
            49,
            50,
            51,
            52,
            53,
            54,
            55,
            56,
            57,
            58,
            59,
            60
          ],
          "resolution": [
            "720p"
          ]
        }
      ]
    },
    {
      "id": "pavo-seedance-2.6-flash",
      "label": "Seedance 2.6 Flash·720P 极速出片 · 570 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:10",
          "videoReference:5",
          "audioReference:5"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            20,
            21,
            22,
            23,
            24,
            25,
            26,
            27,
            28,
            29,
            30
          ],
          "resolution": [
            "720p"
          ]
        }
      ]
    },
    {
      "id": "alnitak-happywan-480p",
      "label": "HappyWan·480P 残秒慢速有概率非常慢 · 60 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:50",
          "audioReference:10"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            2,
            3,
            4,
            5,
            6,
            7,
            8,
            9,
            10
          ],
          "resolution": [
            "480p"
          ]
        }
      ]
    },
    {
      "id": "alnitak-wan-3.0-480p",
      "label": "Wan 3.0·480P 残秒 · 60 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:10",
          "audioReference:5"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            2,
            3,
            4,
            5,
            6,
            7,
            8,
            9,
            10
          ],
          "resolution": [
            "480p"
          ]
        }
      ]
    },
    {
      "id": "cygnus-seedance-2.6-flash-a-720p",
      "label": "Seedance 2.6 Flash·720P 特价 · 450 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:10",
          "audioReference:5"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            20,
            21,
            22,
            23,
            24,
            25,
            26,
            27,
            28,
            29,
            30
          ],
          "resolution": [
            "720p"
          ]
        }
      ]
    },
    {
      "id": "deneb-seedance-2.0-fast-720p-a",
      "label": "Seedance 2.0 Fast·720P 满参不卡脸 · 210 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:9",
          "videoReference:3",
          "audioReference:3"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15
          ],
          "resolution": [
            "720p"
          ]
        }
      ]
    },
    {
      "id": "yzh-muse-video-2-0",
      "label": "Muse Video 2.0·720P（夜总会线） · 90 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference"
      ],
      "durationResolutionMap": [
        {
          "duration": [
            5,
            30
          ],
          "resolution": [
            "720p"
          ]
        }
      ]
    },
    {
      "id": "manju-gpt-image-2-6",
      "label": "GPT Image 2.6·牧野直连 · 3 Credits/request",
      "type": "image",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:15"
        ]
      ]
    },
    {
      "id": "xg-seedance2-5-pp",
      "label": "Seedance 2.5 PP·星光·480P/720P（星光线） · 450 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference"
      ],
      "durationResolutionMap": [
        {
          "duration": [
            4,
            5,
            6,
            8,
            10,
            12,
            15,
            20,
            25,
            30
          ],
          "resolution": [
            "480p",
            "720p"
          ]
        }
      ]
    },
    {
      "id": "acrux-kling-4.5-frames",
      "label": "Kling 4.5·1080P 首尾帧按条稳定 · 825 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference"
      ],
      "durationResolutionMap": [
        {
          "duration": [
            5
          ],
          "resolution": [
            "1080p"
          ]
        }
      ]
    },
    {
      "id": "maia-seedance-2.6-line2-special",
      "label": "Seedance 2.6·720P 特价专线2 · 525 Credits/request",
      "type": "video",
      "mode": [
        "text",
        "singleImage",
        "multiReference",
        [
          "imageReference:10",
          "audioReference:5"
        ]
      ],
      "durationResolutionMap": [
        {
          "duration": [
            4,
            5,
            6,
            7,
            8,
            9,
            10,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            20,
            21,
            22,
            23,
            24,
            25,
            26,
            27,
            28,
            29,
            30
          ],
          "resolution": [
            "720p"
          ]
        }
      ]
    }
  ],
  async generateVideo(request: any): Promise<any[]> {
    const apiKey = (this.config.apiKey || "").trim();
    const project = (this.config.project || "").trim();
    if (!apiKey || !project) throw Object.assign(new Error("请填写 API Key 与项目编号"), { code: "MEDIA_TASK_FAILED" });
    const signal = AbortSignal.any([AbortSignal.timeout(40 * 60_000), ...(this.signal ? [this.signal] : [])]);
    const body: Record<string, unknown> = { project, providerId: "multiTenant", modelId: request.model, prompt: request.prompt };
    if (request.duration) body.duration = Number(request.duration);
    if (request.resolution) body.resolution = request.resolution;
    if (request.ratio && /^\d+:\d+$/.test(String(request.ratio))) body.ratio = request.ratio;
    const images = await uploadAll.call(this, request.images ?? [], apiKey, project, signal);
    const videos = await uploadAll.call(this, request.videos ?? [], apiKey, project, signal);
    const audios = await uploadAll.call(this, request.audios ?? [], apiKey, project, signal);
    if (request.firstFrame) body.firstFrame = await upload.call(this, mediaUrl(request.firstFrame), apiKey, project, signal);
    if (request.lastFrame) body.lastFrame = await upload.call(this, mediaUrl(request.lastFrame), apiKey, project, signal);
    if (images.length) body.images = images;
    if (videos.length) body.videos = videos;
    if (audios.length) body.audios = audios;
    const task = await api.call(this, "/v1/videos/generations", body, apiKey, signal);
    if (!task?.id) throw Object.assign(new Error("提交失败：未返回任务号"), { code: "MEDIA_TASK_FAILED" });
    await this.saveTaskData?.({ kind: "media", mediaType: "video", taskId: task.id, model: request.model, baseUrlHash: String(this.tool.hash(base.call(this))), deadline: Date.now() + 40 * 60_000 });
    return pollTask(this, apiKey, project, task.id, signal);
  },
  async resumeTask(data: MediaTaskData): Promise<any[]> {
    const apiKey = (this.config.apiKey || "").trim();
    const project = (this.config.project || "").trim();
    if (data?.kind !== "media" || typeof data.taskId !== "string" || data.baseUrlHash !== String(this.tool.hash(base.call(this)))) throw Object.assign(new Error("任务恢复数据无效或站点已变更"), { code: "MEDIA_TASK_FAILED" });
    const deadline = Number.isFinite(data.deadline) ? Math.max(data.deadline - Date.now(), 60_000) : 30 * 60_000;
    return pollTask(this, apiKey, project, data.taskId, AbortSignal.any([AbortSignal.timeout(deadline), ...(this.signal ? [this.signal] : [])]));
  },
  async generateImage(request: any): Promise<any[]> {
    const apiKey = (this.config.apiKey || "").trim();
    const project = (this.config.project || "").trim();
    if (!apiKey || !project) throw Object.assign(new Error("请填写 API Key 与项目编号"), { code: "MEDIA_TASK_FAILED" });
    const signal = AbortSignal.any([AbortSignal.timeout(10 * 60_000), ...(this.signal ? [this.signal] : [])]);
    const body: Record<string, unknown> = { project, providerId: "multiTenant", modelId: request.model, prompt: request.prompt };
    const ratio = String(request.ratio || "");
    if (/^(\d+)x(\d+)$/i.test(ratio)) { const m = /^(\d+)x(\d+)$/i.exec(ratio)!; body.size = `${m[1]}x${m[2]}`; }
    const images = await uploadAll.call(this, request.images ?? [], apiKey, project, signal);
    if (images.length) body.images = images;
    const result = await api.call(this, "/v1/images/generations", body, apiKey, signal);
    const files = Array.isArray(result?.data) ? result.data : [];
    const uid = await userId.call(this, apiKey, signal);
    const out: any[] = [];
    for (const f of files) {
      if (!f?.path) continue;
      const b64 = await downloadBytes.call(this, `${base.call(this)}/p/${project}/${uid}/${f.path}`, signal);
      out.push({ mediaType: "image", type: "base64", mimeType: f.mimeType || "image/png", name: "image." + String(f.mimeType || "image/png").split("/")[1], data: b64 });
    }
    if (!out.length) throw Object.assign(new Error("出图失败：未返回文件"), { code: "MEDIA_TASK_FAILED" });
    return out;
  },
};

async function pollTask(self: any, apiKey: string, project: string, taskId: string, signal: AbortSignal): Promise<any[]> {
  while (true) {
    const t = await api.call(self, "/v1/tasks/status", { project, taskIds: [taskId] }, apiKey, signal);
    const task = Array.isArray(t?.data) ? t.data[0] : undefined;
    const st = String(task?.state || "").toLowerCase();
    if (st === "succeeded" || st === "success" || st === "completed") {
      const refs = filesOf(task);
      if (!refs.length) throw Object.assign(new Error("任务完成但未返回文件"), { code: "MEDIA_TASK_FAILED" });
      const uid = await userId.call(self, apiKey, signal);
      const signalD = AbortSignal.any([AbortSignal.timeout(10 * 60_000), ...(self.signal ? [self.signal] : [])]);
      const out: any[] = [];
      for (const f of refs) {
        const b64 = await downloadBytes.call(self, `${base.call(self)}/p/${project}/${uid}/${f.path}`, signalD);
        out.push({ mediaType: f.mimeType?.startsWith("audio/") ? "audio" : f.mimeType?.startsWith("image/") ? "image" : "video", type: "base64", mimeType: f.mimeType, name: "media." + String(f.mimeType || "video/mp4").split("/")[1], data: b64 });
      }
      return out;
    }
    if (st === "failed" || st === "cancelled" || st === "canceled") {
      const msg = task?.result?.message || task?.result?.error?.message || "生成失败";
      throw Object.assign(new Error(String(msg)), { code: "MEDIA_TASK_FAILED" });
    }
    await wait(signal, 8000);
  }
}

// 估价：只读不扣费。单价取自 models 各自 label 尾部「· N Credits/request|秒」；
// 按秒模型按本次请求时长合计，图片按张数合计；解析不到单价时返回 null（价签显示供应商结算）。
definition.getPrice = async function (this: any, request: any): Promise<{ price: string; tips: string; totalAmount: number } | null> {
  try {
    const modelId = String(request?.model || "");
    const model = Array.isArray(definition.models) ? definition.models.find((m: any) => m?.id === modelId) : undefined;
    const match = model ? String(model.label || "").match(/·\s*([\d.]+)\s*Credits\/(request|秒)\s*$/) : undefined;
    if (!model || !match) return null;
    const unit = Number(match[1]);
    const perSecond = match[2] === "秒";
    let total = unit;
    let note = "";
    if (perSecond) {
      const duration = Number(request?.duration);
      if (!Number.isFinite(duration) || duration <= 0) return null; // 时长未知时不猜，按时长计费以实际结算为准
      total = Math.round(unit * duration * 100) / 100;
      note = `按秒计费（${duration} 秒）`;
    } else if (request?.type === "image") {
      const n = Math.max(1, Math.min(64, Math.floor(Number(request?.n) || 1)));
      total = unit * n;
      if (n > 1) note = `${n} 张`;
    }
    return { price: `${total} Credits`, tips: ["平台售价，按实际用量结算", note].filter(Boolean).join(" · "), totalAmount: total };
  } catch {
    return null;
  }
};

export default definition;
