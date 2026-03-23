process.stdin.setEncoding("utf8");
let data = "";
process.stdin.on("data", (chunk) => {
  data += chunk;
});
process.stdin.on("end", () => {
  process.stdout.write(`# Mock Output\n\n${data.trim()}\n`);
});
