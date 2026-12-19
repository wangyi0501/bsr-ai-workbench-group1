/* 方片组_前端原型 局域网分享服务（零依赖，仅 Node 内置 http）
   用法：node serve.js  → http://<本机IP>:4180/  */
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const ROOT = __dirname;
const PORT = 4180;
const MIME = {".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",
  ".css":"text/css; charset=utf-8",".png":"image/png",".jpg":"image/jpeg",".svg":"image/svg+xml",".ico":"image/x-icon",
  ".json":"application/json; charset=utf-8",".pdf":"application/pdf",".md":"text/markdown; charset=utf-8"};
http.createServer((req,res)=>{
  try{
    let p = decodeURIComponent(req.url.split("?")[0]);
    if (p === "/" || p === "/index.html") p = "/index.html";
    if (p === "/share" || p === "/share/") p = "/share.html";   /* 分享页：链接 + 二维码 */
    if (p === "/admin") { res.writeHead(301, {"Location": "/admin/"}); return res.end(); }
    if (p === "/admin/") p = "/admin/admin.html";  /* 后台管理端 */
    const file = path.join(ROOT, path.normalize(p).replace(/^([.][.][\\\/])+/,""));
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end("Forbidden"); }
    fs.readFile(file,(e,buf)=>{
      if(e){ res.writeHead(404,{"Content-Type":"text/plain; charset=utf-8"}); return res.end("404 Not Found"); }
      res.writeHead(200,{"Content-Type":MIME[path.extname(file).toLowerCase()]||"application/octet-stream",
        "X-Content-Type-Options":"nosniff","Cache-Control":"no-cache"});
      res.end(buf);
    });
  }catch(e){ res.writeHead(400); res.end("Bad Request"); }
}).listen(PORT,"0.0.0.0",()=>console.log("prototype serving at http://0.0.0.0:"+PORT));
