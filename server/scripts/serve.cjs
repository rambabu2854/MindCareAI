const {execFileSync}=require('node:child_process');
execFileSync(process.execPath,['scripts/init-db.cjs'],{stdio:'inherit'});
require('../dist/index');
