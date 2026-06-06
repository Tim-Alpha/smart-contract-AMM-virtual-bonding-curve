use crate::{error::PumpError, states::Config};
use anchor_lang::prelude::*;

#[derive(Accounts)]
pub struct TogglePause<'info> {
    #[account(mut)]
    admin: Signer<'info>,

    #[account(
        mut,
        seeds = [Config::SEED_PREFIX.as_bytes()],
        bump,
    )]
    global_config: Account<'info, Config>,
}

impl<'info> TogglePause<'info> {
    pub fn process(&mut self) -> Result<()> {
        // Only authority can toggle pause state
        require!(
            self.global_config.authority.eq(&self.admin.key()),
            PumpError::PauseAuthorizationFailed
        );
        
        // Toggle the pause state
        let current_state = self.global_config.paused;
        self.global_config.paused = !current_state;
        
        // Log the action
        if self.global_config.paused {
            msg!("Program paused by admin");
        } else {
            msg!("Program unpaused by admin");
        }
        
        Ok(())
    }
} 