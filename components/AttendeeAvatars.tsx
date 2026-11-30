"use client";
import { Mail } from "lucide-react";
import type { AttendeeProfile, CalEvent } from "@/lib/types";
import { Avatar, AvatarFallback, AvatarGroup, AvatarGroupCount } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item";
import { RSVP_LABEL, initials } from "@/components/people";

type Attendee = CalEvent["attendees"][number];
const MAX = 3;

/** Stacked avatars for the other people in a meeting. Hover (or focus) one for a quick contact card. */
export function AttendeeAvatars({ attendees, profiles }: { attendees: Attendee[]; profiles?: AttendeeProfile[] }) {
  const others = attendees.filter((a) => !a.self);
  if (!others.length) return null;
  const byEmail = new Map((profiles ?? []).map((p) => [p.email.toLowerCase(), p]));

  return (
    <AvatarGroup className="-space-x-1.5">
      {others.slice(0, MAX).map((a) => {
        const prof = byEmail.get(a.email.toLowerCase());
        const name = prof?.name ?? a.name ?? a.email;
        return (
          <HoverCard key={a.email}>
            <HoverCardTrigger render={<button type="button" className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={name} />}>
              <Avatar className="ring-2 ring-background"><AvatarFallback className="text-xs">{initials(prof?.name ?? a.name, a.email)}</AvatarFallback></Avatar>
            </HoverCardTrigger>
            <HoverCardContent className="w-72">
              <div className="flex flex-col gap-2">
                <Item className="p-0">
                  <ItemMedia><Avatar><AvatarFallback>{initials(prof?.name ?? a.name, a.email)}</AvatarFallback></Avatar></ItemMedia>
                  <ItemContent>
                    <ItemTitle>{name}</ItemTitle>
                    <ItemDescription>{[prof?.role, prof?.company].filter(Boolean).join(" · ") || a.email}</ItemDescription>
                  </ItemContent>
                </Item>
                <div className="flex flex-wrap items-center gap-2">
                  {a.responseStatus && <Badge variant="secondary">{RSVP_LABEL[a.responseStatus] ?? a.responseStatus}</Badge>}
                  <Button size="xs" variant="outline" nativeButton={false} render={<a href={`mailto:${a.email}`} />}><Mail /> Email</Button>
                </div>
                {prof ? <p className="text-xs text-muted-foreground">{prof.summary}</p>
                  : <p className="text-xs text-muted-foreground">Open Meeting prep to see what Divina found about {a.name ?? "this person"}.</p>}
              </div>
            </HoverCardContent>
          </HoverCard>
        );
      })}
      {others.length > MAX && <AvatarGroupCount className="text-xs">+{others.length - MAX}</AvatarGroupCount>}
    </AvatarGroup>
  );
}
