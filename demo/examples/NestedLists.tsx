import { useScrollBlock, type UseScrollBlockOptions } from '../../src';
import './NestedLists.css';

const chapters = [
  'Project setup',
  'Design tokens',
  'Layout and spacing',
  'Typography',
  'Icons',
  'Buttons',
  'Form controls',
  'Popovers',
  'Navigation',
  'Notifications',
  'Testing',
];

export const NestedLists = (options: UseScrollBlockOptions) => {
  const scrollProps = useScrollBlock(options);

  return (
    <div {...scrollProps} className="outline" tabIndex={0} role="region" aria-label="Handbook">
      <strong>Design handbook</strong>
      <ol aria-label="Chapters" tabIndex={0}>
        {chapters.map((chapter) => (
          <li key={chapter}>{chapter}</li>
        ))}
      </ol>
      <strong>Appendix</strong>
      <ul>
        <li>Accessibility checklist</li>
        <li>Browser testing</li>
        <li>Release notes</li>
        <li>Migration guide</li>
      </ul>
    </div>
  );
};
