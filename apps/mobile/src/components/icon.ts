import { styled } from "nativewind";
import Check from "lucide-react-native/icons/check";
import LogOut from "lucide-react-native/icons/log-out";
import Pencil from "lucide-react-native/icons/pencil";
import Trash2 from "lucide-react-native/icons/trash-2";

const colored = {
  className: { nativeStyleMapping: { color: "color" }, target: "style" },
} as const;

export const CheckIcon = styled(Check, colored);
export const LogOutIcon = styled(LogOut, colored);
export const PencilIcon = styled(Pencil, colored);
export const Trash2Icon = styled(Trash2, colored);
