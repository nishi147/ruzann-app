export const LegalPage = ({ type = 'privacy' }) => {
  const isPrivacy = type === 'privacy';
  return (
    <div className="py-16 max-w-3xl mx-auto px-4 sm:px-6 space-y-6">
      <h1 className="font-display text-3xl font-extrabold text-slate-900">
        {isPrivacy ? 'Privacy Policy' : 'Terms and Conditions'}
      </h1>
      <p className="text-sm text-slate-600 leading-relaxed">
        {isPrivacy
          ? 'RUZANN respects your privacy. Student, teacher, and administrator account details, academic records, and assignment submissions are used strictly to deliver educational services and are protected with industry-standard encryption and role-based access controls.'
          : 'By creating a student account or using the RUZANN Learning Management System, you agree to abide by academic integrity standards, respectful classroom conduct, and platform security policies.'}
      </p>
      <p className="text-xs text-slate-400">Last updated: {new Date().getFullYear()}</p>
    </div>
  );
};
