# Bonding Curve Mathematics & Configuration Guide

## Overview
This document explains how the **Virtual Pool AMM** bonding curve works with your specific configuration: **Virtual_Tokens = 10B, Virtual_SOL = 10K, Real_Tokens = 10B, Real_SOL = 0**.

## Key Concept: Dual Pool System

The protocol uses a **dual pool system**:

1. **Virtual Pool**: Uses AMM formula (a*b=k) for price calculations
2. **Real Pool**: Tokens are always transferred from here

## Initial State Configuration

### Environment Variables
```yaml
Virtual_Tokens: 10,000,000,000,000,000    # 10B tokens with 6 decimals
Virtual_SOL: 10,000,000,000,000            # 10K SOL in lamports
Real_Tokens: 10,000,000,000,000,000        # 10B tokens with 6 decimals  
Real_SOL: 0                                 # 0 SOL initially
```

### Key Parameters
- **Total Supply**: 10,000,000,000 (10 billion with 6 decimals)
- **Virtual SOL**: 10,000 SOL (10,000,000,000,000 lamports)
- **Virtual Tokens**: 10,000,000,000 (10 billion with 6 decimals)
- **Real Tokens**: 10,000,000,000 (10 billion with 6 decimals)
- **Real SOL**: 0 (starts empty)

## How It Works

### 1. Buy Operation (SOL → Tokens)
```
User provides: 10 SOL
Virtual Pool: AMM calculates tokens using dx = (Virtual_Tokens * ΔSOL) / (Virtual_SOL + ΔSOL)
Real Pool: Tokens are transferred FROM real pool TO user
Result: Virtual_SOL increases, Virtual_Tokens decreases, Real_Tokens decreases
```

### 2. Sell Operation (Tokens → SOL)
```
User provides: X tokens
Virtual Pool: AMM calculates SOL using dy = (Virtual_SOL * ΔTokens) / (Virtual_Tokens + ΔTokens)
Real Pool: Tokens are transferred FROM user TO real pool
Result: Virtual_SOL decreases, Virtual_Tokens increases, Real_Tokens increases
```

## AMM Formula Implementation

### Buy Formula (SOL → Tokens)
```
dx = (Virtual_Tokens * ΔSOL) / (Virtual_SOL + ΔSOL)
Where:
- dx = tokens out
- ΔSOL = SOL input
- Virtual_Tokens = current virtual token reserves
- Virtual_SOL = current virtual SOL reserves
```

### Sell Formula (Tokens → SOL)
```
dy = (Virtual_SOL * ΔTokens) / (Virtual_Tokens + ΔTokens)
Where:
- dy = SOL out
- ΔTokens = token input
- Virtual_SOL = current virtual SOL reserves
- Virtual_Tokens = current virtual token reserves
```

### Exact Token Calculation (SOL needed for specific tokens)
```
dy = (Virtual_SOL * ΔTokens) / (Virtual_Tokens - ΔTokens)
Where:
- dy = SOL input needed
- ΔTokens = token amount requested
- Virtual_SOL = current virtual SOL reserves
- Virtual_Tokens = current virtual token reserves
```

## Example Scenarios

### Initial State
```
Virtual_Tokens = 10,000,000,000,000,000
Virtual_SOL    = 10,000,000,000,000
Real_Tokens    = 10,000,000,000,000,000
Real_SOL       = 0
```

### 1st Buy: 10 SOL
```
User provides: 10 SOL
Virtual Pool AMM calculates tokens using: dx = (10B * 10) / (10K + 10)
Real Pool transfers tokens to user
Result:
  Virtual_Tokens = 10,000,000,000,000,000 - x tokens
  Virtual_SOL    = 10,000,000,000,000 + 10 SOL
  Real_Tokens    = 10,000,000,000,000,000 - x tokens
  Real_SOL       = 0 + 10 SOL
```

### 2nd Buy: 15 SOL
```
User provides: 15 SOL
Virtual Pool AMM calculates tokens using: dx = (Previous_Virtual_Tokens * 15) / (Previous_Virtual_SOL + 15)
Real Pool transfers tokens to user
Result:
  Virtual_Tokens = Previous - y tokens
  Virtual_SOL    = Previous + 15 SOL
  Real_Tokens    = Previous - y tokens
  Real_SOL       = Previous + 15 SOL
```

### 3rd Buy: 25 SOL
```
User provides: 25 SOL
Virtual Pool AMM calculates tokens using: dx = (Previous_Virtual_Tokens * 25) / (Previous_Virtual_SOL + 25)
Real Pool transfers tokens to user
Result:
  Virtual_Tokens = Previous - z tokens
  Virtual_SOL    = Previous + 25 SOL
  Real_Tokens    = Previous - z tokens
  Real_SOL       = Previous + 25 SOL
```

## Key Benefits

### 1. **Predictable Pricing**
- AMM formula provides consistent price discovery
- No exponential curve complexity
- Price moves based on supply/demand ratio

### 2. **Efficient Token Distribution**
- Tokens always come from real pool
- Virtual pool maintains AMM invariant
- Real pool tracks actual token circulation

### 3. **Fair Market Dynamics**
- Early buyers get fair prices
- Late buyers don't face extreme price increases
- Natural price discovery through trading

## Fee Structure

### Buy Fees
- Platform fee: Configurable (typically 0.5%)
- Creator fee: Configurable (typically 4.5%)
- Total fee: Maximum 5%
- **Fees are deducted from SOL input before AMM calculation**

### Sell Fees
- Platform fee: Configurable (typically 0.5%)
- Creator fee: Configurable (typically 4.5%)
- Total fee: Maximum 5%
- **Fees are deducted from SOL output after AMM calculation**

## Technical Implementation

### Virtual Pool Updates
After each trade, virtual pool reserves are updated to maintain AMM invariant:
```rust
fn update_virtual_reserves(&mut self, sol_delta: i64, token_delta: i64) -> Result<()>
```

### Real Pool Updates
Real pool tracks actual token circulation and SOL accumulation:
```rust
fn update_reserves(&mut self, sol_reserves: u64, token_reserves: u64) -> Result<()>
```

### AMM Calculations
All price calculations use virtual pool reserves with exact formulas:
```rust
fn get_amount_out(&self, delta_y: u64) -> Result<u64>  // SOL → Tokens
fn get_funds_received(&self, delta_x: u64) -> Result<u64>  // Tokens → SOL
fn get_sol_input_for_tokens(&self, token_amount: u64) -> Result<u64>  // Exact tokens
```

## Configuration in Your Protocol

### BondingCurve Structure
```rust
pub struct BondingCurve {
    pub total_supply: u64,              // 10B tokens
    pub target_tokens: u64,             // Funding supply
    pub virtual_sol_reserves: u64,      // 10K SOL (virtual)
    pub virtual_token_reserves: u64,    // 10B tokens (virtual)
    pub real_token_reserves: u64,       // 10B tokens (real)
    pub real_sol_reserves: u64,         // 0 SOL (real)
    pub creator_fee: u64,               // Creator fee in bps
    pub creator: Pubkey,                // Creator address
}
```

### Initialization
```rust
pub fn initialize(
    &mut self,
    total_supply: u64,           // 10B tokens
    target_tokens: u64,          // Funding supply
    creator_fee: Option<u64>,    // Creator fee or auto-calculate
    creator: Pubkey,             // Creator address
    project_fee_percent: u64,    // Project fee in bps
) -> Result<()>
```

## Summary

This implementation provides:
- **Virtual Pool**: AMM pricing with exact formulas: dx = (Virtual_Tokens * ΔSOL) / (Virtual_SOL + ΔSOL) for buys, dy = (Virtual_SOL * ΔTokens) / (Virtual_Tokens + ΔTokens) for sells
- **Real Pool**: Actual token circulation and SOL accumulation
- **Fair Pricing**: No exponential price increases
- **Efficient Distribution**: Tokens always from real pool
- **Predictable Economics**: AMM-based price discovery

The system maintains the AMM invariant in the virtual pool while ensuring all token transfers happen through the real pool, creating a fair and efficient token distribution mechanism.
