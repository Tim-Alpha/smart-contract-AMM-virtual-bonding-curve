use anchor_lang::prelude::*;

#[error_code]
pub enum PumpError {
    #[msg("Not authorized address")]
    NotAuthorized,

    #[msg("Fee recipient address is not match with the one in the config")]
    IncorrectFeeRecipient,

    #[msg("The value is not in the expected range")]
    IncorrectValue,

    #[msg("Amount out is smaller than required amount")]
    ReturnAmountTooSmall,

    #[msg("Amount out is Bigger than Maximum amount")]
    ReturnAmountTooBig,

    #[msg("An overflow or underflow occurred during the calculation")]
    OverflowOrUnderflowOccurred,

    #[msg("Insufficient SOL balance in curve account")]
    InsufficientSolBalance,

    #[msg("Insufficient remaining tokens in the curve")]
    InsufficientRemainingTokens,
    
    #[msg("Insufficient remaining tokens in the curve")]
    InsufficientLpTokens,

    #[msg("Operation would exceed target tokens")]
    ExceedsTargetTokens,

    #[msg("Calculation error in bonding curve")]
    CalculationError,

    #[msg("Invalid token amount")]
    InvalidTokenAmount,
    
    #[msg("Program is paused")]
    ProgramPaused,
    
    #[msg("Only the authority can toggle pause")]
    PauseAuthorizationFailed,
    
    #[msg("Invalid direction parameter for swap")]
    InvalidDirection,
    
    #[msg("Insufficient token supply available")]
    InsufficientTokenSupply,

    #[msg("Insufficient token balance in user account")]
    InsufficientTokenBalance,

    #[msg("Creator fee is too high (max 4.5%)")]
    CreatorFeeTooHigh,

    #[msg("Incorrect creator")]
    IncorrectCreator,

    #[msg("Slippage tolerance exceeded")]
    SlippageExceeded,

    #[msg("User token account is missing")]
    MissingTokenAccount,

    // protocol-related
    #[msg("Total fees exceed 100% (10000 bps)")]
    FeesTooLarge,
    #[msg("Protocol operations are paused")]
    ContractPaused,
    #[msg("Unauthorized")]
    Unauthorized,
    #[msg("Overflow or arithmetic error")]
    ArithmeticError,
}
