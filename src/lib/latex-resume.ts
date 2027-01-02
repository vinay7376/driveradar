import type { JobOpportunity, MasterProfile, ProjectItem } from './types';

function escapeLatex(text: string): string {
  return text
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/&/g, '\\&')
    .replace(/%/g, '\\%')
    .replace(/\$/g, '\\$')
    .replace(/#/g, '\\#')
    .replace(/_/g, '\\_')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .replace(/~/g, '\\textasciitilde{}')
    .replace(/\^/g, '\\textasciicircum{}');
}

export function generateLatexResume(params: {
  profile: MasterProfile;
  job: JobOpportunity;
  summary: string;
  prioritizedSkills: string[];
  selectedProjects: ProjectItem[];
}): string {
  const { profile, job, summary, prioritizedSkills, selectedProjects } = params;
  const name = escapeLatex(profile.name || 'Your Name');
  const contactParts = [profile.email, profile.phone, profile.city]
    .filter(Boolean)
    .map(escapeLatex)
    .join(' \\ $|$ \\ ');
  const linksParts = [profile.github, profile.linkedin, profile.portfolio ?? '']
    .filter(Boolean)
    .map(escapeLatex)
    .join(' \\ $|$ \\ ');

  const projectBlocks =
    selectedProjects.length > 0
      ? selectedProjects
          .map((proj) => {
            const stack = escapeLatex(proj.stack.join(', '));
            const bullets = proj.bullets
              .map((b) => `    \\item ${escapeLatex(b)}`)
              .join('\n');
            return `\\textbf{${escapeLatex(proj.name)}} \\hfill \\textit{${stack}}\n\\begin{itemize}[leftmargin=*, noitemsep, topsep=2pt]\n${bullets}\n\\end{itemize}`;
          })
          .join('\n\n\\vspace{4pt}\n')
      : '% Add verified projects in DriveRadar Master Profile to populate this section.';

  const skillsLine =
    prioritizedSkills.length > 0
      ? escapeLatex(prioritizedSkills.join(', '))
      : '% Add verified skills in DriveRadar Master Profile.';

  return `% Generated truthfully by DriveRadar for ${job.company} — ${job.role}
\\documentclass[10pt,letterpaper]{article}
\\usepackage[margin=0.6in]{geometry}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
\\pagestyle{empty}

\\begin{document}

\\begin{center}
  {\\LARGE \\textbf{${name}}} \\\\[4pt]
  ${contactParts || 'email@example.com'} \\\\
  ${linksParts || ''}
\\end{center}

\\section*{Summary}
${escapeLatex(summary)}

\\section*{Education}
\\textbf{${escapeLatex(profile.college || 'University / College')}} \\hfill Batch ${escapeLatex(profile.batch || '2026')} \\\\
${profile.cgpa ? `CGPA: ${escapeLatex(profile.cgpa)}` : ''}

\\section*{Technical Skills}
${skillsLine}

\\section*{Projects}
${projectBlocks}

\\end{document}
`;
}
