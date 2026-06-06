# Bonding Curve User Guide

## 🚀 Quick Start

Welcome to the Bonding Curve! This guide explains how to buy and sell tokens using our AMM-based system.

## 💡 How It Works

The bonding curve uses **two pools**:
- **Virtual Pool**: Calculates fair prices using AMM formulas
- **Real Pool**: Holds your actual tokens and SOL

**Key Benefits:**
- ✅ Fair pricing based on supply and demand
- ✅ No extreme price spikes
- ✅ Predictable token economics
- ✅ Efficient trading

## 🎯 Trading Operations

### 1. **Buying Tokens (SOL → Tokens)**

#### What Happens
1. You send SOL to the curve
2. Fees are deducted (platform + creator)
3. Remaining SOL goes to the curve
4. You receive tokens based on AMM pricing
5. Both pools update automatically

#### Example
```
You send: 10 SOL
Fees: 0.5 SOL (platform) + 4.5 SOL (creator) = 5 SOL total
Net to curve: 5 SOL
Tokens received: Calculated by AMM formula
```

#### Price Impact
- **Small trades**: Minimal price impact
- **Large trades**: Higher price impact (slippage)
- **Formula**: `dx = (Virtual_Tokens × ΔSOL) / (Virtual_SOL + ΔSOL)`

### 2. **Selling Tokens (Tokens → SOL)**

#### What Happens
1. You send tokens to the curve
2. SOL is calculated using AMM pricing
3. Fees are deducted from SOL output
4. You receive remaining SOL
5. Both pools update automatically

#### Example
```
You send: 1000 tokens
SOL calculated: Using AMM formula
Fees: Deducted from SOL output
Net SOL received: SOL output minus fees
```

#### Price Impact
- **Small trades**: Minimal price impact
- **Large trades**: Higher price impact (slippage)
- **Formula**: `dy = (Virtual_SOL × ΔTokens) / (Virtual_Tokens + ΔTokens)`

## 💰 Fee Structure

### Fee Breakdown
- **Platform Fee**: 0.5% (configurable)
- **Creator Fee**: 4.5% (configurable)
- **Total Fee**: Maximum 5%

### When Fees Apply
- **Buy**: Fees deducted from SOL input before token calculation
- **Sell**: Fees deducted from SOL output after token calculation

### Example Calculation
```
Input: 100 SOL
Platform Fee: 0.5 SOL (0.5%)
Creator Fee: 4.5 SOL (4.5%)
Total Fees: 5 SOL (5%)
Net to Curve: 95 SOL
```

## 📊 Understanding Pricing

### Price Discovery
- **Initial Price**: Set by virtual pool reserves (10K SOL vs 10B tokens)
- **Price Movement**: Based on trading activity and AMM formulas
- **No Manipulation**: Prices determined by mathematical formulas

### Slippage
- **Definition**: Price difference between expected and actual execution
- **Small Trades**: Low slippage, close to current price
- **Large Trades**: Higher slippage due to AMM mechanics
- **Formula**: `Slippage = (Expected_Price - Actual_Price) / Expected_Price`

### Price Impact Examples

#### Small Trade (1 SOL)
```
Expected Price: 0.00001 SOL per token
Actual Price: ~0.00001 SOL per token
Slippage: < 0.01%
```

#### Large Trade (100 SOL)
```
Expected Price: 0.00001 SOL per token
Actual Price: ~0.0000105 SOL per token
Slippage: ~5%
```

## 🔄 Pool Updates

### After Each Trade

#### Virtual Pool (Pricing)
- **Buy**: SOL increases, tokens decrease
- **Sell**: SOL decreases, tokens increase
- **Maintains**: AMM invariant (a*b=k)

#### Real Pool (Assets)
- **Buy**: SOL increases, tokens decrease
- **Sell**: SOL decreases, tokens increase
- **Tracks**: Actual asset custody

### Example Pool Updates

#### Before Trade
```
Virtual Pool: 10B tokens, 10K SOL
Real Pool: 10B tokens, 0 SOL
```

#### After 10 SOL Buy
```
Virtual Pool: ~9.999B tokens, 10.01K SOL
Real Pool: ~9.999B tokens, 5 SOL
```

## ⚠️ Important Considerations

### 1. **Minimum Amounts**
- Ensure your trade meets minimum requirements
- Very small amounts may result in 0 tokens due to rounding

### 2. **Slippage Protection**
- Set reasonable slippage tolerance
- Large trades will have higher slippage

### 3. **Gas Costs**
- Each trade requires SOL for transaction fees
- Consider gas costs when planning trades

### 4. **Market Conditions**
- High volatility may increase slippage
- Consider trading during stable periods

## 🛡️ Security Features

### Built-in Protections
- ✅ **Overflow Protection**: Prevents mathematical errors
- ✅ **Supply Validation**: Ensures sufficient tokens available
- ✅ **Fee Caps**: Maximum 5% total fees
- ✅ **State Consistency**: Both pools updated atomically

### User Responsibilities
- 🔒 **Secure Wallet**: Keep your private keys safe
- 🔒 **Verify Transactions**: Double-check transaction details
- 🔒 **Monitor Balances**: Track your token and SOL balances

## 📈 Advanced Strategies

### 1. **Dollar Cost Averaging**
- Buy small amounts regularly
- Reduces impact of price volatility
- Lower slippage per trade

### 2. **Timing Trades**
- Monitor trading volume
- Trade during low-activity periods
- Consider market sentiment

### 3. **Portfolio Management**
- Diversify across multiple assets
- Don't invest more than you can afford to lose
- Regular portfolio rebalancing

## 🆘 Troubleshooting

### Common Issues

#### "Insufficient Token Supply"
- **Cause**: Not enough tokens in real pool
- **Solution**: Wait for more tokens to become available

#### "Return Amount Too Small"
- **Cause**: Trade amount below minimum threshold
- **Solution**: Increase trade amount or adjust slippage

#### "Insufficient SOL Balance"
- **Cause**: Not enough SOL for fees or trade
- **Solution**: Add more SOL to your wallet

### Getting Help
- Check transaction logs for error details
- Verify your wallet has sufficient balances
- Ensure you're using the correct program ID

## 📚 Additional Resources

### Documentation
- [Complete Technical Documentation](./BONDING_CURVE_COMPLETE_DOCUMENTATION.md)
- [Implementation Summary](./IMPLEMENTATION_SUMMARY.md)
- [Bonding Curve Explanation](./BONDING_CURVE_EXPLANATION.md)

### Code Examples
- [Test Scripts](./test.js)
- [TypeScript Tests](./tests/bonding-curve-math.ts)

### Support
- Check program logs for detailed information
- Verify transaction status on Solana Explorer
- Review error messages for specific issues

## 🎉 Ready to Trade!

You now have a complete understanding of how the bonding curve works. The system is designed to be:

- **Fair**: AMM-based pricing ensures market-driven rates
- **Efficient**: Dual-pool architecture optimizes asset management
- **Secure**: Comprehensive error handling and validation
- **Transparent**: Clear fee structure and pricing mechanisms

Happy trading! 🚀
