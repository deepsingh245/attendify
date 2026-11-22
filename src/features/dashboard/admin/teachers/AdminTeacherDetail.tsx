import { Link, useNavigate, useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { getTeacherData } from '@/firebase/teachersUtils';
import { Teacher, Class, Student, AttendanceRecord } from '@/firebase/interfaces/user.interface';
import GlobalLoader from '@/components/ui/global-loader';
import { TeacherProfileCard } from './TeacherProfileCard';
import { PerformanceMetrics } from './PerformanceMetrics';
import { WeeklySchedule } from './WeeklySchedule';
import { RecentActivity } from './RecentActivity';
import StatCard from '@/components/shared/StatCard';
import { ArrowLeft, BookOpen, Users, BarChart, DollarSign } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { parseDateKey } from '@/lib/date';
import { getAllAttendance } from '@/firebase/AttendanceUtils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Bar, BarChart as ReBarChart, ResponsiveContainer, XAxis, YAxis, Tooltip } from 'recharts';

type TeacherDetailData = {
    teacher: Teacher;
    classes: Class[];
    students: Student[];
    attendance: AttendanceRecord[];
}

export default function AdminTeacherDetail() {
    const { id } = useParams<{ id: string }>();
    const [teacherData, setTeacherData] = useState<TeacherDetailData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const navigate = useNavigate();

    useEffect(() => {
        if (!id) {
            setLoading(false);
            return;
        }
        // Ignore responses for a previous :id (fast navigation) or after unmount.
        let ignore = false;
        const fetchData = async () => {
            setLoading(true);
            setError(null);
            try {
                const [teacherDetails, attendance] = await Promise.all([
                    getTeacherData(id),
                    getAllAttendance() // This could be optimized to fetch only relevant attendance
                ]);
                if (ignore) return;

                if (teacherDetails.teacher) {
                    const classIds = new Set(teacherDetails.classes.map(c => c.id));
                    setTeacherData({
                        teacher: teacherDetails.teacher,
                        classes: teacherDetails.classes,
                        students: teacherDetails.students,
                        attendance: attendance.filter(a => classIds.has(a.classId))
                    });
                } else {
                    setTeacherData(null);
                }
            } catch (err) {
                if (ignore) return;
                console.error('Failed to load teacher detail data', err);
                setTeacherData(null);
                setError('Could not load this teacher. Please try again later.');
            } finally {
                if (!ignore) setLoading(false);
            }
        };
        fetchData();
        return () => {
            ignore = true;
        };
    }, [id]);

    if (loading) {
        return <GlobalLoader show={true} message="Loading teacher data..." />;
    }

    if (!teacherData) {
        return (
            <div className="p-6 flex flex-col items-center gap-4 text-center">
                <p className="text-muted-foreground">{error ?? 'Teacher not found.'}</p>
                <Button variant="outline" onClick={() => navigate('/admin/teachers')}>
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Back to teachers
                </Button>
            </div>
        );
    }

    const { teacher, classes, students, attendance } = teacherData;

    // Calculations for stats
    const totalStudents = students.length;
    const totalClasses = classes.length;
    const avgAttendance = classes.length > 0 ? Math.round(
        classes.reduce((acc, c) => {
            const classAttendance = attendance.filter(a => a.classId === c.id);
            const present = classAttendance.filter(a => a.status === 'Present' || a.status === 'Late').length;
            return acc + (classAttendance.length > 0 ? (present / classAttendance.length) * 100 : 0);
        }, 0) / classes.length
    ) : 0;
    
    // Placeholder for earnings
    const monthlyEarnings = 4400; 

    // Data for Class Attendance Trend Chart
    const currentYear = new Date().getFullYear();
    const monthlyTrendData = Array.from({ length: 12 }, (_, i) => {
        const month = new Date(currentYear, i).toLocaleString('default', { month: 'short' });
        const monthAttendance = attendance.filter(a => {
            const d = parseDateKey(a.date);
            return d.getFullYear() === currentYear && d.getMonth() === i;
        });
        const present = monthAttendance.filter(a => a.status === 'Present' || a.status === 'Late').length;
        const total = monthAttendance.length;
        return {
            month,
            attendance: total > 0 ? (present / total) * 100 : 0,
        };
    });


    return (
        <div className="p-4 sm:p-6 space-y-6">
            <div className="flex flex-col lg:flex-row gap-6">
                {/* Left Column: Profile */}
                <TeacherProfileCard teacher={teacher} />

                {/* Right Column: Main Content */}
                <div className="flex-1 space-y-6">
                    {/* Top Stats */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <StatCard
                            title="Total Students"
                            value={totalStudents}
                            icon={<Users className="w-5 h-5 text-white" />}
                            subtitle="Across assigned classes"
                            gradient="from-blue-500 to-indigo-600"
                            colorText="text-blue-100"
                        />
                        <StatCard
                            title="Classes Assigned"
                            value={totalClasses}
                            icon={<BookOpen className="w-5 h-5 text-white" />}
                            subtitle="Current term"
                            gradient="from-purple-500 to-fuchsia-600"
                            colorText="text-purple-100"
                        />
                        <StatCard
                            title="Class Avg. Attendance"
                            value={`${avgAttendance}%`}
                            icon={<BarChart className="w-5 h-5 text-white" />}
                            subtitle="Average across classes"
                            gradient="from-green-500 to-emerald-600"
                            colorText="text-green-100"
                        />
                        <StatCard
                            title="Monthly Earnings"
                            value={`$${monthlyEarnings.toLocaleString()}`}
                            icon={<DollarSign className="w-5 h-5 text-white" />}
                            subtitle="Placeholder value"
                            gradient="from-amber-500 to-orange-600"
                            colorText="text-amber-100"
                        />
                    </div>
                    
                    {/* Middle Row Charts */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <Card>
                            <CardHeader>
                                <CardTitle>Class Attendance Trend</CardTitle>
                                <CardDescription>Monthly avg. across assigned classes</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="h-60">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <ReBarChart data={monthlyTrendData}>
                                            <XAxis dataKey="month" fontSize={12} tickLine={false} axisLine={false} />
                                            <YAxis fontSize={12} tickLine={false} axisLine={false} unit="%" />
                                            <Tooltip cursor={{ fill: 'rgba(124, 110, 240, 0.1)'}} contentStyle={{ background: 'rgba(5, 5, 15, 0.9)', borderColor: 'rgba(255,255,255,0.2)' }}/>
                                            <Bar dataKey="attendance" fill="#7c6ef0" radius={[4, 4, 0, 0]} />
                                        </ReBarChart>
                                    </ResponsiveContainer>
                                </div>
                            </CardContent>
                        </Card>
                        <PerformanceMetrics />
                    </div>

                    {/* Bottom Row Info */}
                     <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <Card className="lg:col-span-1">
                            <CardHeader>
                                <CardTitle>Assigned Classes</CardTitle>
                                <CardDescription>Current term</CardDescription>
                            </CardHeader>
                            <CardContent>
                                {classes.length === 0 ? (
                                    <p className="text-sm text-muted-foreground">No classes assigned.</p>
                                ) : (
                                    <ul className="space-y-2">
                                        {classes.map(c => (
                                            <li key={c.id}>
                                                <Link
                                                    to={`/admin/classes/${c.id}`}
                                                    className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm text-foreground hover:bg-muted"
                                                >
                                                    <span className="font-medium">{c.className || c.id}</span>
                                                    <span className="text-xs text-muted-foreground">
                                                        {c.students?.length ?? 0} students
                                                    </span>
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </CardContent>
                        </Card>
                        <WeeklySchedule />
                    </div>

                    <RecentActivity />
                </div>
            </div>
        </div>
    );
}
