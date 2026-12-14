import {invoke} from '../codex.mjs'
const picture=process.argv[2]==='picture'
const prompt=picture?'这是对电商工作群内置出图功能的验收。请调用内置 image_generation 工具生成一张方形产品主图，原色棉帆布袋正面居中，正面以深棕色中文丝印短句“把下一章，背回家。”，帆布袋里面露出两本淡彩书籍的书脊，米白无缝背景，柔和斜射光，真实电商产品摄影，无其他文字和标志。无需其他工具。完成后简单告知。':'这是对应用联网功能的验收。请使用内置 web_search 搜索 OpenAI Codex CLI 官方文档，只给一个来源链接。'
const result=await invoke({picture,search:!picture,prompt,signal:new AbortController().signal,status:console.log})
console.log(result)
if(picture&&!result.images.length)process.exitCode=1
