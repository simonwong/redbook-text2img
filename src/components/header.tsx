import { HeaderActions } from "./header-actions";
import { HeaderBrand } from "./header-brand";
import { HeaderNav } from "./header-nav";

export const Header = () => (
  <header className="flex h-13 shrink-0 items-center gap-2 px-1 sm:gap-4 lg:grid lg:grid-cols-[1fr_auto_1fr]">
    <HeaderBrand />
    <HeaderNav />
    <HeaderActions />
  </header>
);
