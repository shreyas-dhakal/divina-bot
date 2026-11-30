"use client";
import { Copy, ExternalLink, Mail } from "lucide-react";
import { toast } from "sonner";
import type { AttendeeProfile } from "@/lib/types";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Card, CardContent } from "@/components/ui/card";
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { initials } from "@/components/people";

const CONFIDENCE: Record<AttendeeProfile["confidence"], "default" | "secondary" | "outline"> = {
  high: "default", medium: "secondary", low: "outline",
};

/** A contact card for one meeting attendee: who they are, how to reach them, and what Divina found. */
export function ContactCard({ p }: { p: AttendeeProfile }) {
  const label = p.name ?? p.email;
  const subtitle = [p.role, p.company].filter(Boolean).join(" · ");

  const copy = async () => {
    try { await navigator.clipboard.writeText(p.email); toast.success("Email copied"); }
    catch { toast.error("Couldn't copy the email"); }
  };

  return (
    <Card size="sm">
      <CardContent className="flex flex-col gap-3">
        <Item className="p-0">
          <ItemMedia>
            <Avatar size="lg"><AvatarFallback>{initials(p.name, p.email)}</AvatarFallback></Avatar>
          </ItemMedia>
          <ItemContent>
            <ItemTitle>{label}</ItemTitle>
            <ItemDescription>{subtitle || p.email}</ItemDescription>
          </ItemContent>
          <ItemActions>
            <ButtonGroup>
              <Tooltip>
                <TooltipTrigger render={<Button variant="outline" size="icon-sm" aria-label={`Email ${label}`} nativeButton={false} render={<a href={`mailto:${p.email}`} />} />}>
                  <Mail />
                </TooltipTrigger>
                <TooltipContent>Email {p.email}</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger render={<Button variant="outline" size="icon-sm" aria-label="Copy email" onClick={() => void copy()} />}>
                  <Copy />
                </TooltipTrigger>
                <TooltipContent>Copy email</TooltipContent>
              </Tooltip>
            </ButtonGroup>
          </ItemActions>
        </Item>

        <div className="flex flex-wrap items-center gap-2">
          {subtitle && <span className="text-xs text-muted-foreground">{p.email}</span>}
          <Badge variant={CONFIDENCE[p.confidence]}>{p.confidence} confidence</Badge>
        </div>

        <p className="text-sm">{p.summary}</p>

        {(p.webFindings.length > 0 || p.emailHistory.length > 0) && (
          <Accordion>
            {p.webFindings.length > 0 && (
              <AccordionItem value="web">
                <AccordionTrigger>Around the web ({p.webFindings.length})</AccordionTrigger>
                <AccordionContent>
                  <ul className="flex flex-col gap-2">
                    {p.webFindings.map((w) => (
                      <li key={w.url} className="text-sm">
                        <a href={w.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline">
                          {w.title}<ExternalLink className="size-3" />
                        </a>
                        {w.snippet && <p className="text-xs text-muted-foreground">{w.snippet}</p>}
                      </li>
                    ))}
                  </ul>
                </AccordionContent>
              </AccordionItem>
            )}
            {p.emailHistory.length > 0 && (
              <AccordionItem value="email">
                <AccordionTrigger>From your emails ({p.emailHistory.length})</AccordionTrigger>
                <AccordionContent>
                  <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">{p.emailHistory.map((h, i) => <li key={i}>{h}</li>)}</ul>
                </AccordionContent>
              </AccordionItem>
            )}
          </Accordion>
        )}
      </CardContent>
    </Card>
  );
}
