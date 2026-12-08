import {spawn} from "node:child_process";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const args=process.argv.slice(2).filter((a)=>a!=="--strictPort").map((a)=>a==="--host"?"--hostname":a.replace(/^--host=/,"--hostname="));
const cli=spawn(process.execPath,[require.resolve("next/dist/bin/next"),"dev",...args],{stdio:"inherit"});
for(const signal of ["SIGINT","SIGTERM"])process.on(signal,()=>cli.kill(signal));
cli.on("error",error=>{console.error(error.message);process.exitCode=1});
cli.on("exit",code=>{process.exitCode=code??0});
