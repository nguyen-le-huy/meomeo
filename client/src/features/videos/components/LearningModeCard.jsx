import { Captions, Headphones, Languages, Mic } from "lucide-react";
import { Card } from "../../../components/ui/card.jsx";
import { Button } from "../../../components/ui/button.jsx";

const modeIcons = {
  dictation: Headphones,
  shadowing: Mic,
  bilingual: Languages,
  reading: Captions,
};
const modeTints = {
  dictation: "bg-notion-peach text-notion-peach-ink",
  shadowing: "bg-notion-lavender text-notion-lavender-ink",
  bilingual: "bg-notion-sky text-notion-sky-ink",
  reading: "bg-notion-mint text-notion-mint-ink",
};

export default function LearningModeCard({ desc, mode, onSelectMode, title }) {
  const Icon = modeIcons[mode] || Headphones;

  return (
    <Card className="overflow-hidden bg-cream-soft transition hover:border-coral/40">
      <Button
        className="flex h-full w-full min-w-0 flex-col gap-2.5 whitespace-normal rounded-lg bg-transparent px-4 py-4 text-coal hover:bg-cream sm:gap-3 sm:px-5 sm:py-7"
        onClick={() => onSelectMode(mode)}
        type="button"
        variant="ghost"
      >
        <span className={`grid h-12 w-12 place-items-center rounded-lg sm:h-14 sm:w-14 ${modeTints[mode] || ""}`}>
          <Icon size={24} />
        </span>
        <div className="min-w-0 space-y-0.5 text-center sm:space-y-1">
          <span className="block text-wrap font-display text-[0.95rem] font-medium leading-snug sm:text-base">
            {title}
          </span>
          <span className="block text-wrap text-xs leading-snug text-ink-muted sm:leading-relaxed">
            {desc}
          </span>
        </div>
      </Button>
    </Card>
  );
}
