// src/config.ts

import { Raydium, TxVersion } from '@raydium-io/raydium-sdk-v2'
import { Connection, Keypair, clusterApiUrl } from '@solana/web3.js'
import bs58 from 'bs58'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'

// Load wallet (you should replace this with your own method)
// Option 1: Load from keypair file
// const loadKeypairFromFile = () => {
//   const keypairPath = path.join(os.homedir(), '.config', 'solana', 'id.json')
//   const secretKeyString = fs.readFileSync(keypairPath, 'utf8')
//   const secretKey = Uint8Array.from(JSON.parse(secretKeyString))
//   return Keypair.fromSecretKey(secretKey)
// }

// Option 2: From base58 string (more secure to use env variables)
const owner = Keypair.fromSecretKey(bs58.decode(process.env.PRIVATE_KEY || 'zs2AVgKpPQsefcVr5SCBbc4m9qqQNzKKBtGZVydK8Whia7zzXHVEXoyxGo9ZN54B86XTRFVc8TMiU5HRXjcKPPi'))

// export const owner = loadKeypairFromFile()
export const connection = new Connection(clusterApiUrl('devnet'), 'confirmed')
export const txVersion = TxVersion.V0

let raydium: Raydium | undefined
export const initSdk = async () => {
  if (raydium) return raydium
  
  console.log(`Connecting to Solana devnet: ${connection.rpcEndpoint}`)
  
  raydium = await Raydium.load({
    owner,
    connection,
    cluster: 'devnet',
    disableFeatureCheck: true,
    blockhashCommitment: 'finalized',
  })

  return raydium
}