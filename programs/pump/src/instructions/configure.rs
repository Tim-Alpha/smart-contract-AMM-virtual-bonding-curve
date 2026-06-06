use crate::{error::PumpError, states::Config};
use anchor_lang::{prelude::*, system_program};

/// Instruction: Configure global protocol parameters
#[derive(Accounts)]
pub struct Configure<'info> {
    #[account(mut)]
    admin: Signer<'info>,

    #[account(
        init_if_needed,
        payer = admin,
        seeds = [Config::SEED_PREFIX.as_bytes()],
        space = 8 + Config::LEN,
        bump,
    )]
    config: Account<'info, Config>,

    #[account(address = system_program::ID)]
    system_program: Program<'info, System>,
}

impl<'info> Configure<'info> {
    /// Set or update global config; if first-time setup, paused = false
    pub fn process(&mut self, new_config: Config) -> Result<()> {
        require!(
            self.config.authority == Pubkey::default() || self.config.authority == self.admin.key(),
            PumpError::NotAuthorized
        );

        let mut cfg = new_config;
        if self.config.authority == Pubkey::default() {
            cfg.paused = false; // ensure initial setup is unpaused
        }

        self.config.set_inner(cfg);
        Ok(())
    }
}

/// Event emitted on authority change
#[event]
pub struct AuthorityUpgraded {
    pub previous_authority: Pubkey,
    pub new_authority: Pubkey,
    pub timestamp: i64,
}

/// Instruction: Upgrade the authority of the protocol
#[derive(Accounts)]
pub struct UpgradeAuthority<'info> {
    #[account(mut)]
    authority: Signer<'info>,

    #[account(
        mut,
        seeds = [Config::SEED_PREFIX.as_bytes()],
        bump,
        constraint = config.authority == authority.key() @ PumpError::NotAuthorized,
    )]
    config: Account<'info, Config>,

    /// New authority to set
    /// CHECK: only the key is used; no signing required
    new_auth: AccountInfo<'info>,
}

impl<'info> UpgradeAuthority<'info> {
    /// Update the config authority and emit event
    pub fn process(&mut self) -> Result<()> {
        let previous_authority = self.config.authority;

        self.config.authority = self.new_auth.key();

        emit!(AuthorityUpgraded {
            previous_authority,
            new_authority: self.new_auth.key(),
            timestamp: Clock::get()?.unix_timestamp,
        });

        Ok(())
    }
}
