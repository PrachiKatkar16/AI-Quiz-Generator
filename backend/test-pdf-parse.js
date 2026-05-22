const { PDFParse } = require('pdf-parse');
const fs = require('fs');
const buffer = fs.readFileSync('sample.pdf');
console.log('PDFParse is', typeof PDFParse);
const parser = new PDFParse({ data: buffer });
console.log('parser class created');
parser.getText().then(r => {
  console.log('textlen', r.text.length);
  return parser.destroy();
}).catch(e => {
  console.error('err', e);
  process.exit(1);
});
