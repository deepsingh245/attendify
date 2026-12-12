import { useEffect, useState, useMemo } from "react";
import { getAllTeachers, addTeacher } from "@/firebase/teachersUtils";
import { Teacher } from "@/firebase/interfaces/user.interface";
import AddUserModal, { Field } from "@/components/modals/addUserModal";
import GlobalLoader from "@/components/ui/global-loader";
import { dangerToast, successToast } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Download, Plus, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { TeacherCard } from "./TeacherCard";
import { getAllClasses } from "@/firebase/adminUtils";
import { getAllAttendance } from "@/firebase/AttendanceUtils";

const subjects = ['All', 'History', 'English', 'Mathematics', 'Science', 'Computer Science', 'Geography', 'Physical Education'];

type AugmentedTeacher = Teacher & { attRate: number; experience: number };

export const TeachersList: React.FC = () => {
    const [allTeachers, setAllTeachers] = useState<AugmentedTeacher[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [activeFilter, setActiveFilter] = useState('All');

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                const [teachers, classes, attendance] = await Promise.all([
                    getAllTeachers(),
                    getAllClasses(),
                    getAllAttendance(),
                ]);

                const augmentedTeachers = teachers.map(teacher => {
                    // Calculate attendance rate
                    const teacherClasses = classes.filter(c => c.teacherId === teacher.id);
                    const classIds = teacherClasses.map(c => c.id);
                    const teacherAttendance = attendance.filter(a => classIds.includes(a.classId));
                    const present = teacherAttendance.filter(a => a.status === 'Present' || a.status === 'Late').length;
                    const total = teacherAttendance.length;
                    const attRate = total > 0 ? Math.round((present / total) * 100) : 100;

                    // Calculate experience (dummy logic for now)
                    const experience = teacher.createdAt 
                        ? new Date().getFullYear() - new Date(teacher.createdAt).getFullYear() 
                        : Math.floor(Math.random() * 10) + 1; // Fallback for older data

                    return { ...teacher, attRate, experience, classCount: teacherClasses.length };
                });

                setAllTeachers(augmentedTeachers);
            } catch (error) {
                console.error("Error fetching teacher data:", error);
                dangerToast("Failed to load teacher data.");
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, []);

    const filteredTeachers = useMemo(() => {
        let teachers = allTeachers;

        if (activeFilter !== 'All') {
            teachers = teachers.filter(teacher => teacher.subject === activeFilter);
        }

        if (searchQuery) {
            teachers = teachers.filter(teacher =>
                teacher.userName.toLowerCase().includes(searchQuery.toLowerCase())
            );
        }

        return teachers;
    }, [searchQuery, activeFilter, allTeachers]);

    const addTeacherHandler = async (values: Record<string, string>) => {
        setLoading(true);
        try {
            await addTeacher({
                userName: values.name,
                email: values.email,
                subject: values.subject,
                password: values.password,
                classes: [],
            });
            successToast('Teacher added successfully!');
            // Refetch data to show the new teacher
            const teachers = await getAllTeachers();
            // This is a simplified refetch. Ideally, you'd re-run the full augmentation.
            setAllTeachers(teachers.map(t => ({...t, attRate: 100, experience: 0})));
        } catch (error) {
            if (error instanceof Error) {
                dangerToast(`Failed to add teacher: ${error.message}`);
            } else {
                dangerToast('An unexpected error occurred while adding a teacher.');
            }
            // Re-throw so the modal stays open with the entered values and shows the error.
            throw error;
        } finally {
            setLoading(false);
        }
    };

    const teacherFields: Field[] = useMemo(() => [
        { name: "name", label: "Name", required: true },
        { name: "email", label: "Email", type: "email", required: true },
        { name: "password", label: "Temporary password (min 6 characters)", type: "password", required: true },
        { name: "subject", label: "Subject", required: true, type: "select", options: subjects.slice(1).map(s => ({label: s, value: s})) },
    ], []);

    return (
        <div className="p-4 sm:p-6 space-y-6">
            <GlobalLoader show={loading} />
            {/* Page Header */}
            <header className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">Teachers</h1>
                    <p className="text-sm text-muted-foreground mt-1">
                        {allTeachers.length} staff members across {allTeachers.reduce((acc, t) => acc + (t.classCount ?? t.classes?.length ?? 0), 0)} classes · Academic Year 2025–26
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Button variant="outline">
                        <Download className="w-4 h-4 mr-2" />
                        Export
                    </Button>
                     <AddUserModal
                        title="Add Teacher"
                        fields={teacherFields}
                        onSubmit={addTeacherHandler}
                        trigger={
                            <Button>
                                <Plus className="w-4 h-4 mr-2" />
                                Add Teacher
                            </Button>
                        }
                     />
                </div>
            </header>

            {/* Filters */}
            <div className="flex flex-col sm:flex-row gap-4">
                <div className="relative flex-grow">
                    <Search aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                    <Input 
                        placeholder="Search teachers..."
                        aria-label="Search teachers"
                        className="pl-10"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>
                <div className="flex items-center gap-2 overflow-x-auto pb-2">
                    {subjects.map(subject => (
                        <Button 
                            key={subject}
                            variant={activeFilter === subject ? "default" : "secondary"}
                            onClick={() => setActiveFilter(subject)}
                            className="shrink-0"
                        >
                            {subject}
                        </Button>
                    ))}
                </div>
            </div>
            
            {/* Teachers Grid */}
            {!loading && filteredTeachers.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-card py-12 px-4 text-center">
                    <p className="text-muted-foreground">
                        {allTeachers.length === 0
                            ? 'No teachers yet. Use "Add Teacher" to add one.'
                            : searchQuery
                                ? `No teachers match "${searchQuery}".`
                                : 'No teachers match the selected subject.'}
                    </p>
                    {allTeachers.length > 0 && (
                        <Button
                            variant="link"
                            onClick={() => { setSearchQuery(''); setActiveFilter('All'); }}
                        >
                            Clear filters
                        </Button>
                    )}
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredTeachers.map(teacher => (
                        <TeacherCard key={teacher.id} teacher={teacher} />
                    ))}
                </div>
            )}
        </div>
    );
};
export default TeachersList;