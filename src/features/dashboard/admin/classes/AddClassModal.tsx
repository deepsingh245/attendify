// src/features/dashboard/admin/classes/AddClassModal.tsx
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Teacher } from "@/firebase/interfaces/user.interface";
import { useState } from "react";

export interface AddClassValues {
    className: string;
    teacherId: string;
}

interface AddClassModalProps {
    isOpen: boolean;
    onClose: () => void;
    /** Resolve to `false` (or throw) to keep the dialog open, e.g. when the save failed. */
    onSubmit: (values: AddClassValues) => Promise<boolean | void> | boolean | void;
    teachers: Teacher[];
}

const AddClassModal: React.FC<AddClassModalProps> = ({ isOpen, onClose, onSubmit, teachers }) => {
    const [className, setClassName] = useState('');
    const [teacherId, setTeacherId] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const resetForm = () => {
        setClassName('');
        setTeacherId('');
        setError(null);
    };

    const handleClose = () => {
        if (submitting) return;
        resetForm();
        onClose();
    };

    const handleSubmit = async (e?: React.FormEvent) => {
        e?.preventDefault();
        const trimmedName = className.trim();
        if (!trimmedName) {
            setError('Class name is required.');
            return;
        }
        if (!teacherId) {
            setError('Please select a teacher.');
            return;
        }
        setError(null);
        setSubmitting(true);
        try {
            const result = await onSubmit({ className: trimmedName, teacherId });
            if (result !== false) {
                resetForm();
                onClose();
            }
        } catch {
            // The caller is responsible for surfacing the error; keep the form open with its values.
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => { if (!open) handleClose(); }}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Add New Class</DialogTitle>
                    <DialogDescription>Enter the details for the new class.</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} noValidate>
                    <div className="grid gap-4 py-4">
                        <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-2 sm:gap-4">
                            <Label htmlFor="className" className="sm:text-right">Class Name</Label>
                            <Input
                                id="className"
                                value={className}
                                onChange={(e) => setClassName(e.target.value)}
                                className="sm:col-span-3"
                                required
                                aria-invalid={error === 'Class name is required.' || undefined}
                                aria-describedby={error ? 'add-class-error' : undefined}
                            />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-2 sm:gap-4">
                            <Label htmlFor="teacher" className="sm:text-right">Teacher</Label>
                            <Select value={teacherId} onValueChange={setTeacherId}>
                                <SelectTrigger
                                    id="teacher"
                                    className="sm:col-span-3"
                                    aria-invalid={error === 'Please select a teacher.' || undefined}
                                    aria-describedby={error ? 'add-class-error' : undefined}
                                >
                                    <SelectValue placeholder="Select a teacher" />
                                </SelectTrigger>
                                <SelectContent>
                                    {teachers.map(teacher => (
                                        <SelectItem key={teacher.id} value={teacher.id}>{teacher.userName}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        {error && (
                            <p id="add-class-error" role="alert" className="text-sm text-destructive">{error}</p>
                        )}
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={handleClose} disabled={submitting}>Cancel</Button>
                        <Button type="submit" disabled={submitting}>
                            {submitting ? 'Adding...' : 'Add Class'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};

export default AddClassModal;
