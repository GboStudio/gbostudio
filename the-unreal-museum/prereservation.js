/* Pré-réservation de l’accueil. Aucun envoi serveur tant que data-endpoint est vide. */
(function () {
  var form = document.getElementById("prereserveForm");
  if (!form) return;

  var status = document.getElementById("prereserveStatus");
  var copyBtn = document.getElementById("prereserveCopy");
  var mailLink = document.getElementById("prereserveMail");
  var lastText = "";

  function field(id) {
    var el = document.getElementById(id);
    return el ? String(el.value || "").trim() : "";
  }

  function readRequest() {
    return {
      email: field("prereserveEmail"),
      name: field("prereserveName"),
      format: field("prereserveFormat"),
      note: field("prereserveNote")
    };
  }

  function validate(data) {
    if (!data.email || data.email.indexOf("@") < 1) return "Indiquez un e-mail valide.";
    if (!data.name) return "Indiquez un nom ou une marque.";
    if (!data.format) return "Choisissez un format.";
    return "";
  }

  function summary(data) {
    return [
      "Pré-réservation — The Unreal Museum",
      "E-mail : " + data.email,
      "Nom ou marque : " + data.name,
      "Format souhaité : " + data.format,
      "Note / lien : " + (data.note || "—"),
      "",
      "Demande préparée sur la page, en attendant l’ouverture du paiement direct. Aucun paiement n’a été prélevé."
    ].join("\n");
  }

  function mailtoHref(data, text) {
    var to = form.getAttribute("data-mailto") || "contact.gbostudio@gmail.com";
    var subject = "The Unreal Museum — pré-réservation fondateur";
    return "mailto:" + to + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(text);
  }

  function show(message) {
    if (status) status.textContent = message;
  }

  function prepare() {
    var data = readRequest();
    var error = validate(data);
    if (error) {
      show(error);
      return null;
    }
    lastText = summary(data);
    var href = mailtoHref(data, lastText);
    if (mailLink) {
      mailLink.hidden = false;
      mailLink.href = href;
    }
    return { data: data, href: href, text: lastText };
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var endpoint = (form.getAttribute("data-endpoint") || "").trim();
    var prepared = prepare();
    if (!prepared) return;
    if (endpoint) {
      show("Envoi vers le service de réservation…");
      fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(prepared.data)
      }).then(function (response) {
        if (!response.ok) throw new Error("endpoint");
        show("Demande transmise. Le paiement direct n’est pas encore ouvert.");
      }).catch(function () {
        show("L’envoi n’a pas abouti. Votre demande reste prête : ouvrez l’e-mail ou copiez-la.");
      });
      return;
    }
    show("Votre demande est prête. Envoyez-la par e-mail, ou copiez-la. Le paiement direct n’est pas encore ouvert, et rien n’a été transmis à un serveur.");
  });

  document.addEventListener("click", function (event) {
    var link = event.target && event.target.closest && event.target.closest('a[href="#prereservation"], a[href="./#prereservation"]');
    if (!link) return;
    document.querySelectorAll("dialog[open]").forEach(function (dialog) { dialog.close(); });
  });

  if (copyBtn) {
    copyBtn.addEventListener("click", function () {
      var prepared = prepare();
      if (!prepared) return;
      var done = function () {
        show("Demande copiée. Collez-la dans un e-mail vers contact.gbostudio@gmail.com. Rien n’a été transmis à un serveur.");
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(prepared.text).then(done).catch(function () {
          show("La copie a échoué. Ouvrez l’e-mail préparé, ou sélectionnez le texte.");
        });
      } else {
        show("La copie automatique n’est pas disponible. Ouvrez l’e-mail préparé.");
      }
    });
  }
})();
