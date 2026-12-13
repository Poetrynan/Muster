import { cn } from "../../lib/utils";

interface TabsProps {
  tabs: string[];
  activeTab: string;
  onChange: (tab: string) => void;
  className?: string;
}

/**
 * Equal-width tab bar.
 *
 * Glisse's SegmentedControl hardcodes one fixed width for every tab
 * (`--lg-tab-width`, 84px by default). With 7 long labels such as
 * "Announcements", the total exceeds a narrow window and the wrapper's
 * overflow-x-auto paints an ugly horizontal scrollbar. Since every tab must
 * share one width for Glisse's sliding thumb, there is no auto-width mode.
 *
 * This layout splits the available width evenly instead: no scrollbar, no
 * squashed labels, and it keeps the same frosted track + light selected pill.
 */
export function Tabs({ tabs, activeTab, onChange, className }: TabsProps) {
  return (
    <div
      role="tablist"
      className={cn(
        "glass-surface flex w-full max-w-full items-center gap-0.5 rounded-xl p-1",
        className
      )}
    >
      {tabs.map((tab) => {
        const selected = tab === activeTab;
        return (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={selected}
            title={tab}
            onClick={() => onChange(tab)}
            className={cn(
              "min-w-0 flex-1 truncate rounded-lg px-1.5 py-1.5 text-xs font-medium transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
              selected
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
            )}
          >
            {tab}
          </button>
        );
      })}
    </div>
  );
}
