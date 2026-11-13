// Lee la tabla de provincias (Wikipedia, a partir de INDEC, Censo 2022) guardada en tools/cache/w-Provincias_de_Argentina.txt
// y escribe tools/data/provincias.json con nombre, población, superficie y capital.
const fs = require('fs');
const path = require('path');
const t = fs.readFileSync(path.join(__dirname, 'cache', 'w-Provincias_de_Argentina.txt'), 'utf8');
const lines = t.split('\n');
const out = [];
for (let i = 0; i < lines.length; i++) {
  const m = lines[i].match(/^\|\|'''\[\[(?:Provincia (?:de |del )?)?([^\]|]+)(?:\|[^\]]+)?\]\]'''.*\{\{formatnum:(\d+)\}\}/);
  if (!m) continue;
  const area = (lines[i + 1].match(/\|\|\s*([\d\s ]|&nbsp;)+$/) || [''])[0].replace(/[^\d]/g, '');
  const cap = (lines[i + 2].match(/\|\|\[\[([^\]|]+)(?:\|([^\]]+))?\]\]\|\|/) || []);
  out.push({ name: m[1].replace(/ \(Argentina\)$/, ''), pop: +m[2], area: area ? +area : null, capital: cap[2] || cap[1] || null });
}
fs.mkdirSync(path.join(__dirname, 'data'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'data', 'provincias.json'), JSON.stringify(out, null, 1));
console.log(out.length);
out.forEach((p) => console.log(p.name, '|', p.pop, '|', p.area, '|', p.capital));
console.log('suma', out.reduce((a, p) => a + p.pop, 0));
