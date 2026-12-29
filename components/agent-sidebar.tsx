"use client";

import { X } from "lucide-react";
import { AgentChat } from "@/components/agent-chat";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  useSidebar,
} from "@/components/ui/sidebar";

export function AgentSidebar() {
  const { setOpen, setOpenMobile, isMobile } = useSidebar();

  const handleClose = () => {
    if (isMobile) {
      setOpenMobile(false);
    } else {
      setOpen(false);
    }
  };

  return (
    <Sidebar side="right" collapsible="offcanvas">
      <SidebarHeader className="flex-row items-center justify-between border-b border-border px-3 py-2">
        <div className="text-sm font-semibold">Ship It Shop Agent</div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={handleClose}
          aria-label="Close shopping assistant"
          className="md:hidden"
        >
          <X className="size-4" aria-hidden="true" />
        </Button>
      </SidebarHeader>
      <SidebarContent className="overflow-hidden p-0">
        <AgentChat />
      </SidebarContent>
    </Sidebar>
  );
}
