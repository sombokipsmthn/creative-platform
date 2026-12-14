"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetTrigger } from "@/components/ui/sheet";
import { Calendar, Clock, X, Check, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface ReminderPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSetReminder: (date: Date) => void;
  onSetSnooze: (date: Date) => void;
  mode?: "remind" | "snooze";
  defaultDate?: Date;
  defaultTime?: string;
}

export function ReminderPicker({
  open,
  onOpenChange,
  onSetReminder,
  onSetSnooze,
  mode = "remind",
  defaultDate,
  defaultTime
}: ReminderPickerProps) {
  const [selectedDate, setSelectedDate] = useState<Date>(defaultDate || new Date());
  const [selectedTime, setSelectedTime] = useState<string>(defaultTime || "09:00");
  const [isCustom, setIsCustom] = useState(false);

  const now = new Date();
  const currentHour = now.getHours();
  const presets = mode === "remind"
    ? [
        { label: "In 1 hour", hours: 1 },
        { label: "Later today (5pm)", hours: Math.max(1, 17 - currentHour) },
        { label: "Tomorrow 9am", hours: 24 + 9 - currentHour },
        { label: "Next week", hours: 7 * 24 },
      ]
    : [
        { label: "1 hour", hours: 1 },
        { label: "Later today (5pm)", hours: Math.max(1, 17 - currentHour) },
        { label: "Tomorrow 9am", hours: 24 + 9 - currentHour },
        { label: "Next week", hours: 7 * 24 },
      ];

  const handlePreset = (hours: number) => {
    const date = new Date();
    date.setTime(date.getTime() + hours * 60 * 60 * 1000);
    if (mode === "remind") {
      onSetReminder(date);
    } else {
      onSetSnooze(date);
    }
    onOpenChange(false);
  };

  const handleCustom = () => {
    const [hours, minutes] = selectedTime.split(":").map(Number);
    const date = new Date(selectedDate);
    date.setHours(hours, minutes, 0, 0);
    const now = new Date();

    if (date <= now) {
      // Don't allow past dates
      return;
    }

    if (mode === "remind") {
      onSetReminder(date);
    } else {
      onSetSnooze(date);
    }
    onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-md pb-safe">
        <SheetHeader>
          <SheetTitle>{mode === "remind" ? "Set Reminder" : "Snooze Activity"}</SheetTitle>
          <SheetDescription>
            {mode === "remind"
              ? "Choose when you'd like to be reminded about this activity"
              : "Choose when this activity should resurface"}
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-4 py-4">
          <div className="grid grid-cols-2 gap-2">
            {presets.map((preset) => (
              <Button
                key={preset.label}
                variant="outline"
                className="h-auto py-3"
                onClick={() => handlePreset(preset.hours)}
              >
                {preset.label}
              </Button>
            ))}
          </div>

          <div className="border-t pt-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-medium">Custom date & time</p>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsCustom(!isCustom)}
                className="text-xs"
              >
                {isCustom ? <X className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
              </Button>
            </div>

            {isCustom && (
              <div className="space-y-3 animate-in fade-in slide-in-from-top-2">
                <div className="flex gap-2">
                  <div className="flex-1">
                    <label className="sr-only">Select date</label>
                    <Input
                      type="date"
                      value={selectedDate.toISOString().split('T')[0]}
                      onChange={(e) => setSelectedDate(new Date(e.target.value))}
                      min={new Date().toISOString().split('T')[0]}
                      className="w-full"
                    />
                  </div>
                  <div className="relative w-32">
                    <Clock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      type="time"
                      value={selectedTime}
                      onChange={(e) => setSelectedTime(e.target.value)}
                      className="pl-10"
                      aria-label="Select time"
                    />
                  </div>
                </div>
                <Button className="w-full" onClick={handleCustom}>
                  {mode === "remind" ? "Set Reminder" : "Snooze Until"}
                </Button>
              </div>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
