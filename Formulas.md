# Bonding Curve Formulas

## Overview

This document explains the mathematical formulas used in the exponential bonding curve implementation for token swaps.

## Parameters

- **a**: Scaling factor for the curve
- **b**: Slope parameter for the exponential curve
- **x**: Token reserves (current amount of tokens in the bonding curve)
- **y**: SOL reserves (current amount of SOL in the bonding curve)

## Derived Parameters

The curve parameters are derived from target values:

b = curveSlope / targetTokens

expBX = Math.exp(b * targetTokens)

a = (targetSol * b) / (expBX - 1.0)


where:
- `curveSlope` is a configurable parameter (typically 0.5 to 1.0)
- `targetTokens` is the maximum token supply for the bonding curve
- `targetSol` is the funding goal in lamports (SOL)

## Buy Formula (SOL → Tokens)

When a user provides SOL (Δy) to buy tokens, the amount of tokens (Δx) they receive is calculated as:

### Formula


Δx = ln(e^(b*x₀) + (Δy * b / a)) / b - x₀


where:
- `x₀` is the initial token reserves
- `Δy` is the SOL input (after fee deduction)

### Calculation Steps:

1. Deduct fees from input SOL amount: `adjustedAmount = solAmount - (solAmount * feePercent / 100)`
2. Calculate the exponential of current position: `expBX0 = Math.exp(b * x0)`
3. Calculate the new exponential position: `expBX1 = expBX0 + (adjustedAmount * b / a)`
4. Calculate new token position: `x1 = Math.log(expBX1) / b`
5. Calculate token difference: `deltaX = x1 - x0`
6. Round to integer and check against available supply: `tokensOut = Math.min(Math.round(deltaX), availableSupply)`

## Sell Formula (Tokens → SOL)

When a user sells tokens (Δx), the amount of SOL (Δy) they receive is calculated as:

### Formula


Δy = (a/b) * (e^(b*x₀) - e^(b*(x₀-Δx)))


where:
- `x₀` is the initial token reserves
- `Δx` is the token input

### Calculation Steps:

1. Calculate the new token position: `x1 = x0 - tokenAmount`
2. Calculate the exponential values: 
   - `expBX0 = Math.exp(b * x0)`
   - `expBX1 = Math.exp(b * x1)`
3. Calculate SOL output: `deltaY = (a / b) * (expBX0 - expBX1)`
4. Round to integer: `solOutInLamports = Math.round(deltaY)`
5. Deduct fee: `netSolOut = solOutInLamports - (solOutInLamports * feePercent / 100)`
6. Convert to SOL: `solOut = netSolOut / LAMPORTS_PER_SOL`

## Fee Calculation

Fees are calculated differently for buy and sell operations:

- **Buy**: Fees are deducted from the input SOL amount before calculating tokens

  feeLamports = (solAmountInLamports * feePercent) / 100
  adjustedAmount = solAmountInLamports - feeLamports


- **Sell**: Fees are deducted from the output SOL amount after calculating SOL

  feeLamports = (solOutInLamports * feePercent) / 100
  netSolOut = solOutInLamports - feeLamports


## Price Calculation

The current price at any point on the curve is the derivative of the curve at that point:


price = a * e^(b*x)


where `x` is the current token reserves. This represents the price in lamports per token unit.

## Limitations

- The bonding curve has minimum and maximum bounds:
  - Token supply cannot exceed `targetTokens`
  - The curve reaches "completion" when SOL reserves reach `targetSol`
- Very small swap amounts may result in rounding to zero tokens
- Very large swap amounts may be limited by available reserves


This markdown file provides a comprehensive explanation of the mathematical formulas used in the bonding curve implementation, including the buy and sell formulas, parameter derivation, fee calculation, and price determination. It should help in understanding how token amounts and SOL amounts are calculated in your system.
