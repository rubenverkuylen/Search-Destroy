const fs = require("fs");
const dir = "assets/audio";

const files = fs.readdirSync(dir).filter((f) => /\.(mp3|wav)$/i.test(f));
fs.writeFileSync(`${dir}/files.json`, JSON.stringify(files, null, 2));
console.log(`Wrote ${files.length} tracks`);
