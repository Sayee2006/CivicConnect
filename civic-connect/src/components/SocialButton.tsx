import React from "react";

interface SocialButtonProps {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}

const SocialButton: React.FC<SocialButtonProps> = ({
  children,
  onClick,
  disabled,
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-[#dce3df] bg-white text-sm font-semibold text-[#45697b] shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-[#9bb2af] hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
    >
      {children}
    </button>
  );
};

export default SocialButton;