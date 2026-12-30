const b = require("./balance.json");
for (const [k,v] of Object.entries(b)) {
  if (!/^[a-z][a-zA-Z]*$/.test(k) || !Number.isFinite(v)) throw Error(k);
  if (k.endsWith("Chance") && (v<0 || v>1)) throw Error(k);
}
if (b.minGap<40 || b.maxGap<b.minGap || b.speedMin<=0 || b.speedMax<=b.speedMin ||
    b.speedFactor<=0 || b.speedStepMs<=0 || b.moverPeriod<=0 || b.speedStep<0 ||
    b.speedMax*b.speedFactor>10) throw Error("Invalid gap, speed or period");
const fields = Object.entries(b).map(([k,v])=>"    double "+k+" = "+v+";");
require("node:fs").writeFileSync("Balance.hpp", [
  "// Generated from balance.json by compile.sh", "#pragma once",
  "namespace jump {", "struct Balance {", ...fields, "};", "}", ""
].join("\n"));
