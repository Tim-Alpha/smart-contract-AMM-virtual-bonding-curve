import { 
  PublicKey, 
  LAMPORTS_PER_SOL,
} from '@solana/web3.js';
import { 
  getAssociatedTokenAddressSync,
  getAccount,
  getMint
} from "@solana/spl-token";
import { program, PROGRAM_ID, connection2 } from "./connection";

// Helper function to format large numbers
function formatNumber(num: number | bigint | string): string {
  const n = typeof num === 'string' ? parseFloat(num) : Number(num);
  if (isNaN(n)) return '0';
  if (n >= 1e9) return (n / 1e9).toFixed(3) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(3) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(3) + 'K';
  return n.toFixed(6);
}

// Helper function to safely divide BN by a divisor and return formatted result
function bnDivide(bn: any, divisor: number): string {
  if (!bn) return '0';
  
  try {
    // Convert BN to string to avoid overflow
    const bnStr = bn.toString();
    const bnBigInt = BigInt(bnStr);
    const divisorBigInt = BigInt(Math.floor(divisor));
    
    // Perform division using BigInt
    const result = Number(bnBigInt) / divisor;
    return formatNumber(result);
  } catch (error) {
    console.error('Error in bnDivide:', error);
    return '0';
  }
}

// Helper function to convert BN to string safely
function bnToString(bn: any): string {
  if (!bn) return '0';
  return bn.toString();
}

async function getCurveBalances(tokenMint: PublicKey) {
  try {
    console.log("\n=== Bonding Curve Balances ===");
    
    // 1. Get Bonding Curve PDA
    const [bondingCurve] = PublicKey.findProgramAddressSync(
      [Buffer.from("bonding-curve"), tokenMint.toBuffer()],
      PROGRAM_ID
    );
    console.log("Bonding Curve PDA:", bondingCurve.toString());

    // 2. Get Curve Token Account
    const curveTokenAccount = getAssociatedTokenAddressSync(
      tokenMint,
      bondingCurve,
      true
    );
    console.log("Curve Token Account:", curveTokenAccount.toString());

    // 3. Get token mint info for proper decimals
    const mintInfo = await getMint(connection2, tokenMint);
    const tokenDecimals = mintInfo.decimals;
    console.log("Token Decimals:", tokenDecimals);

    // 4. Get SOL balance
    const solBalance = await connection2.getBalance(bondingCurve);
    const solAmount = solBalance / LAMPORTS_PER_SOL;
    console.log("\nSOL Balance:");
    console.log("├── Lamports:", solBalance.toLocaleString());
    console.log("└── SOL:", formatNumber(solAmount));

    // 5. Get Token balance
    const tokenAccount = await getAccount(connection2, curveTokenAccount);
    const tokenAmount = Number(tokenAccount.amount) / Math.pow(10, tokenDecimals);
    console.log("\nToken Balance:");
    console.log("├── Raw:", tokenAccount.amount.toString());
    console.log("└── Tokens:", formatNumber(tokenAmount));

    // 6. Get Bonding Curve State
    const curveState = await program.account.bondingCurve.fetch(bondingCurve);
    console.log("\nBonding Curve State:");
    
    const realSolReserves = bnDivide(curveState.realSolReserves, LAMPORTS_PER_SOL);
    const realTokenReserves = bnDivide(curveState.realTokenReserves, Math.pow(10, tokenDecimals));
    const totalSupply = bnDivide(curveState.totalSupply, Math.pow(10, tokenDecimals));
    const targetTokens = bnDivide(curveState.targetTokens, Math.pow(10, tokenDecimals));
    const creatorFeeBps = bnToString(curveState.creatorFeeBps);
    
    console.log("├── Total Supply:", totalSupply, "tokens");
    console.log("├── Target Tokens:", targetTokens, "tokens");
    console.log("├── Real SOL Reserves:", realSolReserves, "SOL");
    console.log("├── Real Token Reserves:", realTokenReserves, "tokens");
    console.log("├── Creator:", curveState.creator?.toString() || "None");
    console.log("└── Creator Fee BPS:", creatorFeeBps, "(100 bps = 1%)");

    return {
      bondingCurve,
      curveTokenAccount,
      solBalance,
      solAmount,
      tokenBalance: tokenAccount.amount,
      tokenAmount,
      tokenDecimals,
      curveState,
      formattedData: {
        totalSupply,
        targetTokens,
        realSolReserves,
        realTokenReserves,
        creatorFeeBps,
      }
    };

  } catch (error) {
    console.error("❌ Error getting curve balances:", error);
    throw error;
  }
}

// Only run if called directly
if (require.main === module) {
  const tokenMint = new PublicKey(process.argv[2]);
  if (!tokenMint) {
    console.error("❌ Please provide a token mint address as an argument");
    process.exit(1);
  }
  getCurveBalances(tokenMint).catch(console.error);
}

export { getCurveBalances }; 