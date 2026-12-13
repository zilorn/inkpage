import { type Component } from "solid-js";
import { ArrowUpRight } from "lucide-solid";
interface TemplateSummary {
  name: string;
  description: string;
  title: string;
}

export const TemplateCard: Component<{
  template: TemplateSummary;
  index: number;
  onUse: () => void;
}> = props => (
  <button
    type="button"
    class="template-card"
    data-tone={props.index}
    onClick={props.onUse}
  >
    <div class="template-card__preview">
      <div class="template-card__paper">
        <span class="template-card__label">{props.template.name}</span>
        <strong>{props.template.title}</strong>
        <p>{props.template.description}</p>
        <div class="template-card__rule" />
        <div class="template-card__lines">
          <span />
          <span />
          <span />
        </div>
      </div>
    </div>
    <div class="template-card__meta">
      <div>
        <strong>{props.template.name}</strong>
        <p>{props.template.description}</p>
      </div>
      <span class="template-card__arrow">
        <ArrowUpRight size={15} />
      </span>
    </div>
  </button>
);
