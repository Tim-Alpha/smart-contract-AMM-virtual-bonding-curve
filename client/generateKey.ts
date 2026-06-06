import { Wallet, web3 } from '@coral-xyz/anchor';
import bs58 from 'bs58'; // You'll need to install this: npm install bs58

// The array you provided (this can be a seed or entropy for the keypair)
const seed: number[] = [71,18,37,27,177,189,45,140,78,194,133,111,207,79,242,212,160,42,172,111,115,182,201,250,143,137,36,142,105,213,10,48,172,202,207,128,72,180,130,142,206,172,30,141,244,128,9,182,201,189,112,142,103,63,194,169,80,91,41,171,0,79,190,17];

// Load wallet keypair from file
const loadKeypair = (): web3.Keypair => {
  try {
    return web3.Keypair.fromSecretKey(new Uint8Array(seed));    
  } catch (error) {
    console.error("Failed to load keypair:", error);
    throw error;
  }
};

const wallet = new Wallet(loadKeypair()) as Wallet;

// Convert private key to Base58 string
const privateKeyBase58 = bs58.encode(wallet.payer.secretKey);

console.log('Private Key (Base58):', privateKeyBase58);
console.log('Public Key (Base58):', wallet.publicKey.toBase58());

/** Performance Metrics
 * 
 * 4,470,498.483763
 * 4,465,507.721869
 * 4,460,528.090694
 * 4,455,559.553044
 * 4,450,602.071887
 * 4,445,655.610359
 * 4,440,720.131761
 * 44,138,140.320557
 * 
 */