import {readFileSync as read, writeFileSync as write,existsSync} from "node:fs"
import {randomBytes, pbkdf2Sync, createCipheriv} from "node:crypto"
const path='.private/password.txt'
if(!existsSync(path)) write(path, randomBytes(18).toString('base64url'),{flag:'wx',mode:0o600})
const secret=read(path,'utf8').trim()
if(secret.length<14)throw Error('Use a passphrase of at least 14 characters')
const salt=randomBytes(16), iv=randomBytes(12), rounds=650000
const data=read('.private/data.json')
JSON.parse(data)
const key=pbkdf2Sync(secret,salt,rounds,32,'sha256')
const cipher=createCipheriv('aes-256-gcm',key,iv)
const ct=Buffer.concat([cipher.update(data),cipher.final(),cipher.getAuthTag()])
write('vault.js','const archive='+JSON.stringify([rounds,...[salt,iv,ct].map(x=>x.toString('base64'))])+';\n')

