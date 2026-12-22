import React from 'react';

export interface KulvBrandEmblemProps {
  size?: number;
  className?: string;
  decorative?: boolean;
  testId?: string;
}

/**
 * Scalable Nordic botanical crest for KÜLV navigation headers.
 * Uses the exact field-notebook palette (#F7F1E8 parchment, #3E5637 outline,
 * #4F6B45 leaf green, #A9B89A sage, #79634F soil brown, #E08A3C terracotta).
 */
export const KulvBrandEmblem: React.FC<KulvBrandEmblemProps> = ({
  size = 34,
  className = '',
  decorative = false,
  testId = 'kulv_brand_emblem'
}) => {
  return (
    <svg
      data-testid={testId}
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role={decorative ? 'presentation' : 'img'}
      aria-label={decorative ? undefined : 'KÜLV'}
      aria-hidden={decorative || undefined}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#F7F1E8)] ${className}`}
    >
      {/* Subtle botanical arch framing */}
      <circle
        cx="20"
        cy="20"
        r="15.5"
        stroke="#A9B89A"
        strokeWidth="1.2"
        strokeDasharray="2 2.5"
        className="dark:opacity-70"
      />
      {/* Warm soil mound */}
      <path
        d="M9.5 30.5C13.5 26.8 26.5 26.8 30.5 30.5H9.5Z"
        fill="#79634F"
        stroke="#3E5637"
        strokeWidth="1.9"
        className="dark:stroke-[#A9B89A]"
      />
      {/* Central sprout stem */}
      <path
        d="M20 27.5V14.5"
        stroke="#3E5637"
        strokeWidth="2.1"
        className="dark:stroke-[#C8D8B9]"
      />
      {/* Left leaf (leaf green #4F6B45) */}
      <path
        d="M20 21C14.8 19.8 11.4 16.5 12 12.8C16 12.4 19.2 15.6 20 21Z"
        fill="#4F6B45"
        stroke="#3E5637"
        strokeWidth="1.8"
        className="dark:fill-[#6B8F5E] dark:stroke-[#C8D8B9]"
      />
      {/* Right leaf (muted sage #A9B89A) */}
      <path
        d="M20 18.8C24.8 17.6 28 14.5 27.6 11.2C23.8 10.9 20.8 13.8 20 18.8Z"
        fill="#A9B89A"
        stroke="#3E5637"
        strokeWidth="1.8"
        className="dark:fill-[#A9B89A] dark:stroke-[#C8D8B9]"
      />
      {/* Terracotta seed accent */}
      <circle
        cx="20"
        cy="9.2"
        r="2.4"
        fill="#E08A3C"
        stroke="#3E5637"
        strokeWidth="1.5"
        className="dark:stroke-[#C8D8B9]"
      />
    </svg>
  );
};
