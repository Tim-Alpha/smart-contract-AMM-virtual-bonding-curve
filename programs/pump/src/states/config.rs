use anchor_lang::prelude::*;
use crate::constants::*;
use crate::error::PumpError;
use std::convert::TryInto;

#[account]
pub struct Config {
    pub authority: Pubkey,        // admin authority
    pub treasury: Pubkey,    // treasury
    pub paused: bool,             // pause flag
    pub virtual_sol_reserve: u64, // virtual SOL
    pub virtual_token_reserve: u64, // virtual token
    pub token_decimals: u8,       // token decimals
    pub buy_fee_bps: u16,
    pub sell_fee_bps: u16,
    pub project_fee_bps: u16,
    pub bump: u8,                 // PDA bump
    pub _padding: [u8; 7],        // reserved space
}

impl Config {
    pub const SEED_PREFIX: &'static str = "global-config";

    pub const LEN: usize = 8 + 32 + 32 + 1 + 8 + 8 + 1 + 2 + 2 + 2 + 1 + 7;

    pub fn validate_fees(buy_bps: u16, sell_bps: u16, project_bps: u16) -> Result<()> {
        let total = buy_bps as u32 + sell_bps as u32 + project_bps as u32;
        require!(total <= BPS_DENOMINATOR as u32, PumpError::FeesTooLarge);
        Ok(())
    }

    pub fn compute_fee(amount: u64, fee_bps: u16) -> Result<u64> {
        let amt128 = amount as u128;
        let fee128 = (amt128 as u128 * fee_bps as u128) / (BPS_DENOMINATOR as u128);

        // Convert std::num::TryFromIntError -> anchor_lang::error::Error
        fee128.try_into().map_err(|_| PumpError::ArithmeticError.into())
    }

    pub fn apply_project_fee(amount: u64, project_fee_bps: u16) -> Result<(u64, u64)> {
        let fee = Self::compute_fee(amount, project_fee_bps)?;
        Ok((amount.saturating_sub(fee), fee))
    }

    pub fn require_not_paused(&self) -> Result<()> {
        require!(!self.paused, PumpError::ContractPaused);
        Ok(())
    }
}
