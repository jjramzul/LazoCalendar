import { readFileSync, writeFileSync } from "fs";
import ts from "typescript";
const src = ts.transpileModule(readFileSync(process.argv[2],"utf8"),{compilerOptions:{module:"esnext",target:"es2020"}}).outputText;
writeFileSync("/tmp/video.mjs", src);
const { parseVideo } = await import("/tmp/video.mjs");
for (const u of [
 "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1m30s","https://youtu.be/dQw4w9WgXcQ?si=abc","https://youtube.com/shorts/dQw4w9WgXcQ","https://m.youtube.com/watch?v=dQw4w9WgXcQ",
 "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view?usp=sharing","https://drive.google.com/open?id=1AbCdEfGhIjKlMnOp","https://drive.google.com/drive/folders/1AbCdEfGh",
 "https://vimeo.com/123456789","https://vimeo.com/123456789/abcdef1234","https://player.vimeo.com/video/123456789?h=abcdef1234",
 "https://tiktok.com/@a/video/1","javascript:alert(1)","https://evil.com/watch?v=dQw4w9WgXcQ"]) console.log(u.slice(0,60).padEnd(62), JSON.stringify(parseVideo(u)?.src ?? null));
