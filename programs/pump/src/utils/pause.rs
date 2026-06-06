use crate::{error::PumpError, states::Config};
use anchor_lang::prelude::*;

pub fn check_not_paused(config: &Account<Config>) -> Result<()> {
    require!(!config.paused, PumpError::ProgramPaused);
    Ok(())
} 