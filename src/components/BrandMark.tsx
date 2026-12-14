export default function BrandMark({ size = 'small' }: { size?: 'small' | 'large' }) {
  const large = size === 'large';
  return (
    <span className="inline-flex items-center gap-2">
      <img src="/favicon.svg" alt="" className={large ? 'h-9 w-9' : 'h-6 w-6'} />
      <span className={large ? 'text-[26px] font-semibold tracking-tight' : 'text-[17px] font-semibold tracking-tight'}>
        YB <span className="text-accent">Search</span>
      </span>
    </span>
  );
}
