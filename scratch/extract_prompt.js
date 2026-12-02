const fs = require('fs');
const readline = require('readline');
const rl = readline.createInterface({
  input: fs.createReadStream('C:/Users/Samarthsm/.gemini/antigravity/brain/a6c55b21-ba90-4b2b-a918-60a20e1a1044/.system_generated/logs/transcript_full.jsonl')
});
rl.on('line', (line) => {
  if (line.includes('"step_index":2088')) {
    try {
      const parsed = JSON.parse(line);
      fs.writeFileSync('scratch/prompt_2088.txt', parsed.content || '');
      console.log('Saved prompt_2088.txt, length:', (parsed.content || '').length);
    } catch(e) {
      console.error(e);
    }
  }
});
