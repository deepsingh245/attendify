// src/features/dashboard/admin/teachers/WeeklySchedule.tsx
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const schedule = {
    MON: ["9A", "Free", "11C"],
    TUE: ["Free", "10B", "Free"],
    WED: ["9A", "Free", "11C"],
    THU: ["Free", "10B", "Free"],
    FRI: ["9A", "Free", "11C"],
};

const days = ["MON", "TUE", "WED", "THU", "FRI"] as const;
const periodCount = Math.max(...days.map(day => schedule[day].length));

export const WeeklySchedule = () => {
    return (
        <Card>
            <CardHeader>
                <CardTitle>Weekly Schedule</CardTitle>
                <CardDescription>Current timetable</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="grid grid-cols-5 gap-2 text-center">
                    {days.map(day => (
                        <div key={day} className="text-xs font-bold text-muted-foreground">{day}</div>
                    ))}
                    {/* Row-major grid: iterate periods (rows) outer, days (columns) inner so each column is one day */}
                    {Array.from({ length: periodCount }, (_, period) =>
                        days.map(day => ({ key: `${day}-${period}`, slot: schedule[day][period] ?? 'Free' }))
                    ).flat().map(({ key, slot }) => (
                        <div
                            key={key}
                            className={`p-3 rounded-md text-sm ${slot !== 'Free' ? 'bg-purple-600/20 text-purple-300 font-semibold' : 'bg-muted/50 text-muted-foreground'}`}
                        >
                            {slot}
                        </div>
                    ))}
                </div>
            </CardContent>
        </Card>
    );
};
