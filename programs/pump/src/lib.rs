#![allow(deprecated)]
use anchor_lang::prelude::*;

pub mod constants;
pub mod error;
pub mod instructions;
pub mod states;
pub mod utils;
pub mod events;

// Re-export the Config type
pub use states::Config;

use crate::instructions::*;

declare_id!("GN8161XTBbmEdxPZsqi2aFJekNk5QnRiPCLr4iUYk2PS");

#[program]
pub mod bump {
    use super::*;

    //  called by admin to set global config
    //  need to check the signer is authority
    pub fn configure(ctx: Context<Configure>, new_config: Config) -> Result<()> {
        ctx.accounts.process(new_config)
    }

    // Toggle program pause state (admin only)
    pub fn toggle_pause(ctx: Context<TogglePause>) -> Result<()> {
        ctx.accounts.process()
    }

    // Upgrade the authority to a new pubkey (current authority only)
    pub fn upgrade_authority(ctx: Context<UpgradeAuthority>) -> Result<()> {
        ctx.accounts.process()
    }

    //  called by a creator to launch a token on the platform
    pub fn launch<'info>(
        ctx: Context<'_, '_, '_, 'info, Launch<'info>>,

        //  metadata
        name: String,
        symbol: String,
        uri: String,
        creator_fee_bps: u16, //convert to bps
        bump_config: u8,
        bump_curve: u8,
    ) -> Result<()> {
        ctx.accounts
            .process(name, symbol, uri, Some(creator_fee_bps), bump_config, bump_curve)
    }

    //  called by a user to swap token/sol
    pub fn swap<'info>(
        ctx: Context<'_, '_, '_, 'info, Swap<'info>>,
        amount: u64,
        direction: u8,
        min_out: u64,
    ) -> Result<()> {
        ctx.accounts
            .process(amount, direction, min_out)
    }
}