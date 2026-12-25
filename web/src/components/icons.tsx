import { ArrowsClockwiseIcon } from "@phosphor-icons/react/dist/ssr/ArrowsClockwise";
import { ArrowsMergeIcon } from "@phosphor-icons/react/dist/ssr/ArrowsMerge";
import { BankIcon } from "@phosphor-icons/react/dist/ssr/Bank";
import { BriefcaseIcon } from "@phosphor-icons/react/dist/ssr/Briefcase";
import { CalculatorIcon } from "@phosphor-icons/react/dist/ssr/Calculator";
import { CaretDownIcon } from "@phosphor-icons/react/dist/ssr/CaretDown";
import { CertificateIcon } from "@phosphor-icons/react/dist/ssr/Certificate";
import { ChartLineUpIcon } from "@phosphor-icons/react/dist/ssr/ChartLineUp";
import { ClockIcon } from "@phosphor-icons/react/dist/ssr/Clock";
import { CodeIcon } from "@phosphor-icons/react/dist/ssr/Code";
import { UsersThreeIcon } from "@phosphor-icons/react/dist/ssr/UsersThree";
import { DotsThreeIcon } from "@phosphor-icons/react/dist/ssr/DotsThree";
import { DropIcon } from "@phosphor-icons/react/dist/ssr/Drop";
import { EyeIcon } from "@phosphor-icons/react/dist/ssr/Eye";
import { HandCoinsIcon } from "@phosphor-icons/react/dist/ssr/HandCoins";
import { InfoIcon } from "@phosphor-icons/react/dist/ssr/Info";
import { KeyIcon } from "@phosphor-icons/react/dist/ssr/Key";
import { ListIcon } from "@phosphor-icons/react/dist/ssr/List";
import { ListBulletsIcon } from "@phosphor-icons/react/dist/ssr/ListBullets";
import { LockKeyIcon } from "@phosphor-icons/react/dist/ssr/LockKey";
import { PaperPlaneTiltIcon } from "@phosphor-icons/react/dist/ssr/PaperPlaneTilt";
import { PercentIcon } from "@phosphor-icons/react/dist/ssr/Percent";
import { MagnifyingGlassIcon } from "@phosphor-icons/react/dist/ssr/MagnifyingGlass";
import { SparkleIcon } from "@phosphor-icons/react/dist/ssr/Sparkle";
import { ArrowUpRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowUpRight";
import { PiggyBankIcon } from "@phosphor-icons/react/dist/ssr/PiggyBank";
import { PlusCircleIcon } from "@phosphor-icons/react/dist/ssr/PlusCircle";
import { SealCheckIcon } from "@phosphor-icons/react/dist/ssr/SealCheck";
import { CircleIcon } from "@phosphor-icons/react/dist/ssr/Circle";
import { SquaresFourIcon } from "@phosphor-icons/react/dist/ssr/SquaresFour";
import { StorefrontIcon } from "@phosphor-icons/react/dist/ssr/Storefront";
import { SwapIcon } from "@phosphor-icons/react/dist/ssr/Swap";
import { MoonStarsIcon } from "@phosphor-icons/react/dist/ssr/MoonStars";
import { DropHalfBottomIcon } from "@phosphor-icons/react/dist/ssr/DropHalfBottom";
import { VaultIcon } from "@phosphor-icons/react/dist/ssr/Vault";
import { WalletIcon } from "@phosphor-icons/react/dist/ssr/Wallet";
import { WarningIcon } from "@phosphor-icons/react/dist/ssr/Warning";
import { SunIcon } from "@phosphor-icons/react/dist/ssr/Sun";
import { MoonIcon } from "@phosphor-icons/react/dist/ssr/Moon";
import { GearSixIcon } from "@phosphor-icons/react/dist/ssr/GearSix";
import { CopyIcon } from "@phosphor-icons/react/dist/ssr/Copy";
import { ArrowDownIcon } from "@phosphor-icons/react/dist/ssr/ArrowDown";
import { CursorIcon } from "@phosphor-icons/react/dist/ssr/Cursor";
import { LineSegmentIcon } from "@phosphor-icons/react/dist/ssr/LineSegment";
import { MinusIcon } from "@phosphor-icons/react/dist/ssr/Minus";
import { RectangleIcon } from "@phosphor-icons/react/dist/ssr/Rectangle";
import { TextTIcon } from "@phosphor-icons/react/dist/ssr/TextT";
import { TrashIcon } from "@phosphor-icons/react/dist/ssr/Trash";
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react/dist/ssr/ArrowCounterClockwise";
import { CornersOutIcon } from "@phosphor-icons/react/dist/ssr/CornersOut";
import { CrosshairIcon } from "@phosphor-icons/react/dist/ssr/Crosshair";
import { RulerIcon } from "@phosphor-icons/react/dist/ssr/Ruler";
import { ArrowLeftIcon } from "@phosphor-icons/react/dist/ssr/ArrowLeft";
import { NotebookIcon } from "@phosphor-icons/react/dist/ssr/Notebook";
import { NotePencilIcon } from "@phosphor-icons/react/dist/ssr/NotePencil";
import { SlidersHorizontalIcon } from "@phosphor-icons/react/dist/ssr/SlidersHorizontal";
import { XIcon } from "@phosphor-icons/react/dist/ssr/X";
import { ArrowRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import { PauseIcon } from "@phosphor-icons/react/dist/ssr/Pause";
import { PlayIcon } from "@phosphor-icons/react/dist/ssr/Play";
import { ShieldCheckIcon } from "@phosphor-icons/react/dist/ssr/ShieldCheck";
import { CoinsIcon } from "@phosphor-icons/react/dist/ssr/Coins";
import { XLogoIcon } from "@phosphor-icons/react/dist/ssr/XLogo";

/** Phosphor icons, imported one file each so the page never loads the whole set. */
const ICONS = {
  Portfolio: SquaresFourIcon,
  Yield: PercentIcon,
  Search: MagnifyingGlassIcon,
  Ask: SparkleIcon,
  Out: ArrowUpRightIcon,
  Markets: StorefrontIcon,
  Vault: VaultIcon,
  Stocks: ChartLineUpIcon,
  Certificate: CertificateIcon,
  Add: PlusCircleIcon,
  Save: PiggyBankIcon,
  Borrow: HandCoinsIcon,
  Coins: CoinsIcon,
  Loop: ArrowsClockwiseIcon,
  Pools: DropHalfBottomIcon,
  Halal: MoonStarsIcon,
  Swap: SwapIcon,
  Activity: ListBulletsIcon,
  Key: KeyIcon,
  Tools: CalculatorIcon,
  Manager: BriefcaseIcon,
  More: DotsThreeIcon,
  Wallet: WalletIcon,
  Close: XIcon,
  Seal: SealCheckIcon,
  /** Not on yet, or not done yet. */
  Empty: CircleIcon,
  Info: InfoIcon,
  Warning: WarningIcon,
  Lock: LockKeyIcon,
  Bank: BankIcon,
  Eye: EyeIcon,
  Send: PaperPlaneTiltIcon,
  Merge: ArrowsMergeIcon,
  Drop: DropIcon,
  Clock: ClockIcon,
  Code: CodeIcon,
  People: UsersThreeIcon,
  Caret: CaretDownIcon,
  Menu: ListIcon,
  Sun: SunIcon,
  Moon: MoonIcon,
  Settings: GearSixIcon,
  Copy: CopyIcon,
  Down: ArrowDownIcon,
  Cursor: CursorIcon,
  Line: LineSegmentIcon,
  Level: MinusIcon,
  Box: RectangleIcon,
  Text: TextTIcon,
  Trash: TrashIcon,
  Undo: ArrowCounterClockwiseIcon,
  Tune: SlidersHorizontalIcon,
  Full: CornersOutIcon,
  Bracket: CrosshairIcon,
  Measure: RulerIcon,
  Back: ArrowLeftIcon,
  Next: ArrowRightIcon,
  Pause: PauseIcon,
  Play: PlayIcon,
  Shield: ShieldCheckIcon,
  XLogo: XLogoIcon,
  New: NotePencilIcon,
  Memory: NotebookIcon,
} as const;
export type IconName = keyof typeof ICONS;
export function Icon({ name }: { name: IconName }) {
  const I = ICONS[name];
  return <I className="ph" aria-hidden="true" />;
}
