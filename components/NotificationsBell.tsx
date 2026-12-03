"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { getNotificationsAction, markNotificationsReadAction } from "@/app/actions";

type NotificationItem = {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
};

export function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);

  const load = useCallback(async () => {
    try {
      const data = await getNotificationsAction();
      setItems(data.items);
      setUnread(data.unread);
    } catch {
      // Signed-out or transient errors: bell stays empty.
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleOpenChange = async (next: boolean) => {
    setOpen(next);
    if (next) {
      await load();
      if (unread > 0) {
        await markNotificationsReadAction().catch(() => undefined);
        setUnread(0);
        setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        aria-label="Notifications"
        className="relative flex h-[43px] w-[43px] shrink-0 items-center justify-center rounded-[13px] border border-[rgba(255,255,255,0.09)] bg-[rgba(255,255,255,0.045)] transition-colors hover:bg-[rgba(255,255,255,0.08)] cursor-pointer outline-none"
      >
        <Bell className="h-[19px] w-[19px] text-[#dbe4ec]" />
        {unread > 0 && (
          <span className="absolute top-[9px] right-[10px] h-[7px] w-[7px] rounded-full bg-[#fb7185] shadow-[0_0_8px_#fb7185] pointer-events-none" />
        )}
      </DialogTrigger>
      <DialogContent className="bg-[#0d1117] border-[rgba(255,255,255,0.09)] text-[#f2f5f7] max-w-[90%] rounded-[22px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[#f2f5f7]">
            <Bell className="h-5 w-5 text-[#5eead4]" /> Notifications
          </DialogTitle>
        </DialogHeader>
        <ScrollArea className="max-h-[320px] mt-4 pr-2">
          {items.length === 0 ? (
            <p className="text-[#8b96a3] text-xs text-center py-8 italic">No notifications yet.</p>
          ) : (
            <div className="space-y-3">
              {items.map((n) => (
                <div key={n.id} className="p-3.5 bg-[rgba(255,255,255,0.03)] border border-[rgba(255,255,255,0.09)] rounded-[15px] space-y-1">
                  <p className="text-xs font-bold text-[#f2f5f7]">{n.title}</p>
                  <p className="text-xs text-[#c9d4de] leading-normal">{n.body}</p>
                  <p className="text-[10px] text-[#8b96a3]">{new Date(n.createdAt).toLocaleString()}</p>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
