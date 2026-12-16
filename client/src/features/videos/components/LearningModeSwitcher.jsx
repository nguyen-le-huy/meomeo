import { Captions, Headphones, Languages, Mic } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../../components/ui/select.jsx";
import { cn } from "../../../utils/cn.js";

const modes = [
  { value: "dictation", label: "Nghe - viết chính tả", icon: Headphones },
  { value: "shadowing", label: "Bắt chước phát âm", icon: Mic },
  { value: "bilingual", label: "Xem song ngữ", icon: Languages },
  { value: "reading", label: "Đọc phụ đề", icon: Captions },
];

function getModePath(videoId, mode) {
  if (mode === "reading") return `/videos/${videoId}/reading`;
  if (mode === "bilingual") return `/videos/${videoId}/bilingual`;
  return `/videos/${videoId}?mode=${mode}`;
}

export default function LearningModeSwitcher({ className, contentClassName, current, videoId }) {
  const navigate = useNavigate();

  if (!videoId) return null;

  return (
    <Select
      onValueChange={(mode) => {
        if (mode !== current) navigate(getModePath(videoId, mode));
      }}
      value={current}
    >
      <SelectTrigger aria-label="Chọn chế độ học" className={cn("h-8 w-auto min-w-[170px] shrink-0 gap-2 px-3 text-xs font-medium", className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent className={contentClassName}>
        {modes.map(({ icon: Icon, label, value }) => (
          <SelectItem key={value} value={value}>
            <span className="inline-flex items-center gap-2">
              <Icon size={14} /> {label}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
