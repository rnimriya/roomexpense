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
        className="relative p-2 rounded-full hover:bg-zinc-900 transition-colors cursor-pointer outline-none"
      >
        <Bell className="h-5 w-5 text-zinc-400" />
        {unread > 0 && (
          <span className="absolute top-1 right-1 h-4 min-w-4 px-0.5 bg-red-500 rounded-full border-2 border-zinc-950 flex items-center justify-center text-[8px] font-black text-white pointer-events-none">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </DialogTrigger>
      <DialogContent className="bg-zinc-900 border-zinc-800 text-zinc-50 max-w-[90%] rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-zinc-100">
            <Bell className="h-5 w-5 text-[#82d0ad]" /> Notifications
          </DialogTitle>
        </DialogHeader>
        <ScrollArea className="max-h-[320px] mt-4 pr-2">
          {items.length === 0 ? (
            <p className="text-zinc-550 text-xs text-center py-8 italic">No notifications yet.</p>
          ) : (
            <div className="space-y-3">
              {items.map((n) => (
                <div key={n.id} className="p-3.5 bg-[#181a1b] border border-zinc-850 rounded-xl space-y-1">
                  <p className="text-xs font-bold text-zinc-100">{n.title}</p>
                  <p className="text-xs text-zinc-300 leading-normal">{n.body}</p>
                  <p className="text-[10px] text-zinc-500">{new Date(n.createdAt).toLocaleString()}</p>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
