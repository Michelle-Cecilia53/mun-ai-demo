"use client";
import { useLocale } from "@/lib/i18n";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, Check } from "lucide-react";
import { Modal } from "./ui";
import { countries, modes } from "@/lib/data";
import { useDemo } from "@/lib/store";
import { useRouter } from "next/navigation";
import { conferenceEntry } from "@/lib/conference-flow";
import { activateConference } from "@/lib/conferences";
import { conferenceService, authError } from "@/lib/api";
import { useState } from "react";
const schema = z.object({
  title: z
    .string()
    .trim()
    .min(5, "Use at least 5 characters.")
    .max(100, "Use no more than 100 characters."),
  committee: z.string().min(1, "Please enter a value for this field."),
  agenda: z.string().min(1, "Please enter a value for this field."),
  country: z.string().min(1, "Please enter a value for this field."),
  mode: z.enum(["human", "practice", "research"]),
});
type Fields = z.infer<typeof schema>;
export function CreateConference({
  onClose,
  initialMode = "practice",
}: {
  onClose: () => void;
  initialMode?: Fields["mode"];
}) {
  const { tx, locale } = useLocale();

  const [error, setError] = useState("");
  const { update, notify } = useDemo(),
    router = useRouter();
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<Fields>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: tx("A new chapter in global cooperation"),
      committee: "General Assembly",
      agenda: "Climate resilience & an equitable transition",
      country: "FRA",
      mode: initialMode,
    },
  });
  const mode = watch("mode");
  return (
    <Modal title={tx("New conference")} onClose={onClose}>
      <p>
        {tx(
          "Create a private conference associated with your account. Invitations grant membership; debate remains an educational simulation.",
        )}
      </p>
      <form
        noValidate
        onSubmit={handleSubmit(async (data) => {
          setError("");
          try {
            const created = await conferenceService.create({
              ...data,
              ...(process.env.NEXT_PUBLIC_STATIC_DEMO !== "1" &&
                (data.mode === "human" ||
                  (data.mode === "practice" &&
                    process.env.NEXT_PUBLIC_GUIDED_MEETINGS === "1")) && {
                  guided: true,
                }),
            });
            const id = created.id;
            update((s) =>
              activateConference(
                {
                  ...s,
                  conferences: [created, ...s.conferences],
                },
                id,
                tx,
              ),
            );
            onClose();
            notify(tx("Your conference has been created."));
            router.push(conferenceEntry(created));
          } catch (e) {
            setError(authError(e));
          }
        })}
      >
        {error && (
          <p className="field-error" role="alert">
            {tx(error)}
          </p>
        )}
        <div className="field">
          <label htmlFor="title">{tx("Conference title")}</label>
          <input
            id="title"
            maxLength={100}
            {...register("title")}
            placeholder={tx("An idea worth bringing to the table")}
          />
          {errors.title && (
            <span className="field-error">
              {tx(errors.title.message ?? "Check the information you entered.")}
            </span>
          )}
        </div>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="committee">{tx("Committee")}</label>
            <select id="committee" {...register("committee")}>
              <option value="General Assembly">{tx("General Assembly")}</option>
              <option value="UNESCO">{tx("UNESCO")}</option>
              <option value="World Health Assembly">
                {tx("World Health Assembly")}
              </option>
              <option value="Security Council">{tx("Security Council")}</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="assignment">{tx("Your delegation")}</label>
            <select id="assignment" {...register("country")}>
              {countries.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="field">
          <label htmlFor="agenda">{tx("Agenda")}</label>
          <select id="agenda" {...register("agenda")}>
            <option value="Climate resilience & an equitable transition">
              {tx("Climate resilience & an equitable transition")}
            </option>
            <option value="Responsible AI & digital inclusion">
              {tx("Responsible AI & digital inclusion")}
            </option>
            <option value="Equitable public health preparedness">
              {tx("Equitable public health preparedness")}
            </option>
            <option value="De-escalation & international security">
              {tx("De-escalation & international security")}
            </option>
          </select>
        </div>
        <fieldset className="mode-options">
          <legend>{tx("Choose your experience")}</legend>
          {modes.map((m) => (
            <label key={m.id} className={mode === m.id ? "selected" : ""}>
              <input type="radio" value={m.id} {...register("mode")} />
              <div>
                <strong>{tx(m.label)}</strong>
                <span>{tx(m.detail)}</span>
              </div>
              {mode === m.id && <Check size={14} />}
            </label>
          ))}
        </fieldset>
        <div className="modal-footer">
          <button type="button" className="button" onClick={onClose}>
            {tx("Cancel")}
          </button>
          <button type="submit" disabled={isSubmitting} className="button navy">
            {tx("Create conference")}
            <ArrowRight size={15} />
          </button>
        </div>
      </form>
    </Modal>
  );
}
