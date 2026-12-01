import { registrar, ingresar } from '../services/auth.service.js';
import { guardarToken } from '../sesion.js';
import { $, errores, limpiar } from './ui.js';

// Muestra el formulario elegido y marca su pestaña como seleccionada.
function mode(register) {
  $('#login').hidden = register;
  $('#register').hidden = !register;

  $('#show-login').classList.toggle('selected', !register);
  $('#show-register').classList.toggle('selected', register);
}

$('#show-login').onclick = () => mode(false);
$('#show-register').onclick = () => mode(true);

for (const id of ['login', 'register']) {
  $('#' + id).onsubmit = async e => {
    // Evita que el navegador recargue la página y ponga los datos en la URL.
    e.preventDefault();

    const f = e.currentTarget,
          b = e.submitter;

    // Limpia los mensajes anteriores y bloquea el botón mientras responde la API.
    limpiar(f);
    b.disabled = true;

    try {
      const d = Object.fromEntries(new FormData(f));

      if (id === 'register') {
        // Al crear la cuenta, abre el inicio de sesión con el correo ya escrito.
        await registrar(d);
        mode(false);

        $('#login').elements.email.value = d.email;
        $('#login [data-message]').textContent = 'Cuenta creada. Ahora puedes iniciar sesión.';
        f.reset();
      } else {
        // Guarda el token y abre el inventario o la tienda según el rol del usuario.
        const result = await ingresar(d);
        guardarToken(result.token);

        location.href = result.usuario.rol === 'admin'
          ? 'app.html'
          : 'cliente.html';
      }
    } catch (err) {
      errores(f, err);
    } finally {
      // Reactiva el botón incluso si la petición falla.
      b.disabled = false;
    }
  };
}