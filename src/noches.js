// Noches 2 en adelante: quién viene, qué dice y cómo empieza y termina cada turno.
// e = lo que el protagonista ya sabe de cada línea: e.lucho, e.erica, e.ernesto, e.zahir, e.benitez → 'completa' | 'parcial' | undefined.
// Los personajes NO saben qué anotó el protagonista: solo cambia lo que dicen para no repetir lo ya escuchado.
// Campos de cada cliente: los mismos de la noche 1 (id = modelo, clave = línea de pistas).

// textos que se repiten tal cual de la noche 1 (para recuperar una pista que no se escuchó completa)
export const PISTAS_N1 = {
  benitez: 'Benítez me mandó saludos "a la señora". Nunca le dije que estoy casado.',
  lucho: 'Lucho: "anda alguien raro de noche". ¿Habla de mí o de otro?',
  erica: 'Erica: en el cuarto 12 paraba "una chica muy fina" que se fue sin pagar.',
  ernesto: 'Ernesto vio a una cierva de pollera rosa subir a un auto de la Patrulla.',
  zahir: 'Zahir vende "carne de verdad, de la que acá no se vende". Sabe lo que soy.',
};

export function noche2(e) {
  const ya = (k) => e[k] === 'completa';
  return {
    titulo: 'NOCHE 2',
    entrada: ['Noche 2.', 'Volví al local a las nueve. Sergio ya había levantado la persiana.'],
    sergio: ['Llegaste. Hoy no te explico nada: ya sabés todo.', 'Cociná mientras está tranquilo. Más tarde se llena.'],
    clientes: [
      // 1. rutina: un vecino de siempre que no tiene nada que ver con nada (y que no te conoce)
      { id: 'lobo', clave: 'ramon', nombre: 'Don Ramón', pedido: { carne: 3 }, paciencia: 95,
        hola: 'Buenas, pibe. Tres de carne, como todos los jueves.', pide: 'Tres de carne. Y que sean de carne, ¿eh? No de esas raras.',
        gracias: '¿Y vos de qué manada sos? Acá los lobos nos conocemos todos. A vos no te tengo.', pista: 'Don Ramón: "acá los lobos nos conocemos todos". A mí no me conoce.',
        parcial: 'Don Ramón viene todos los jueves por tres de carne.', mal: 'Pibe, esto no es carne. Bueno, dejá.' },
      // 2. Lucho: nervioso; la Patrulla pasa más seguido
      { id: 'benitez', clave: 'lucho', nombre: 'Lucho', pedido: { jyq: 2 }, paciencia: 80,
        hola: 'Hola… ¿no pasó todavía el patrullero? Últimamente pasa a cada rato.', pide: 'Dos de jamón y queso. Rápido, si puede.',
        gracias: ya('lucho') ? 'Gracias. ¿Te acordás que te dije que anda alguien raro? Ahora dicen que son más de uno. Por eso pasan tanto.'
          : e.lucho === 'parcial' ? 'Gracias. Lo de anoche… no era el horno, ¿eh? El ruido venía de atrás. Dicen que anda alguien raro de noche.'
          : 'Gracias, gracias. Cuidate, eh. Dicen que anda alguien raro de noche.',
        pista: ya('lucho') ? 'Lucho: ahora dicen que "el raro" es más de uno. Por eso pasa tanto la Patrulla.'
          : e.lucho === 'parcial' ? 'Lucho: el ruido de anoche no era el horno, venía de atrás. Y "anda alguien raro de noche".'
          : PISTAS_N1.lucho,
        parcial: 'Lucho dice que la patrulla pasa a cada rato últimamente.', mal: 'Ay, no era esto… no importa, me voy.' },
      // 3. Ernesto: arranca a hablar y pasa la patrulla (el acontecimiento de la noche)
      { id: 'ernesto', clave: 'ernesto', nombre: 'Ernesto', evento: 'patrulla', pedido: { carne: 2 }, paciencia: 85,
        hola: ya('ernesto') ? 'Buenas. Lo de anoche… no lo repita, ¿eh? Yo hablo de más cuando tengo hambre.'
          : e.ernesto === 'parcial' ? 'Buenas. Anoche le pregunté por una cierva y usted no me contestó. La cierva esa…'
          : 'Buenas. Usted es el nuevo. Le quería contar algo. Hace un tiempo vi a una cierva…',
        trasPatrulla: ya('ernesto') ? 'Ese auto no era el de aquella noche. El otro tenía una abolladura acá adelante. …Dos de carne, por favor.'
          : 'Llevaba una pollera rosa. Y se subió a… Nada. No vi nada. Dos de carne, por favor.',
        notaPatrulla: ya('ernesto') ? 'Ernesto: el auto de la Patrulla de aquella noche tenía una abolladura adelante. El de hoy no.'
          : 'Ernesto vio a una cierva de pollera rosa. Cuando pasó la patrulla, se calló.',
        pide: 'Dos de carne. Para llevar.',
        gracias: 'Gracias. Cierre temprano hoy, si puede.', mal: 'No era esto. Hoy estamos todos raros.' },
      // 4. Erica: la gata del chisme; le llama la atención cómo iba el patrullero
      { id: 'erica', clave: 'erica', nombre: 'Erica', pedido: { cebolla: 2, lima: 1 }, paciencia: 80,
        hola: '¿Viste pasar el móvil? Iba despacito. Cuando van despacito es porque buscan algo.', pide: 'Dos de cebolla y una lima, como siempre. ¿Dormiste bien en el 12?',
        gracias: ya('erica') ? 'Ricas. Te mentí un poquito anoche, ¿eh? La chica del 12 pagó todo, por adelantado. Lo que no hizo fue llevarse sus cosas.'
          : 'Mmm, ricas. ¿Sabés que en el 12 paraba una chica muy fina? Se fue sin pagar. No te olvides de pagar vos, querido.',
        pista: ya('erica') ? 'Erica cambió la historia: la chica del 12 pagó por adelantado, pero no se llevó sus cosas.' : PISTAS_N1.erica,
        parcial: 'Erica: la patrulla iba despacio "porque busca algo".', mal: 'Esto no es lo que pedí. Hoy no estás en nada, querido.' },
      // 5. Zahir: esperó a que se fuera el móvil para venir
      { id: 'cuervo-ia', clave: 'zahir', nombre: 'Zahir', misterioso: true, pedido: { verdura: 2, cerveza: 1 }, paciencia: 85,
        hola: e.zahir ? 'Esperé a que pasaran. ¿Te acordás de mí? Bien.' : 'Psst. Vos. El nuevo. Esperé a que se fuera el móvil.',
        pide: 'Dos de verdura y una cerveza. Y vos no me viste.',
        gracias: ya('zahir') ? 'La Patrulla no pasa por las empanadas, ¿sabés? Pasa por los que preguntan. Y vos preguntás mucho con los ojos.'
          : 'Te debo una. Si algún día estas te dejan con hambre… yo tengo otra cosa. Carne de verdad, de la que acá no se vende.',
        pista: ya('zahir') ? 'Zahir: la Patrulla "pasa por los que preguntan". Dice que pregunto con los ojos.' : PISTAS_N1.zahir,
        parcial: 'Zahir esperó a que pasara la patrulla para venir.', mal: '¿Me estás cargando? Esto no es lo mío.' },
      // 6. Benítez: llega a pie, dice que fue una ronda de rutina
      { id: 'perro-ia', clave: 'benitez', nombre: 'Comisario Benítez', pedido: { jyq: 2, agua: 1 }, paciencia: 80,
        hola: 'Buenas. Hoy vengo a pie. ¿Vio pasar el móvil? Ronda de rutina, nada más.', pide: 'Dos de jamón y queso y un agua. Las manos donde las vea, por favor.',
        gracias: ya('benitez') ? 'Gracias. ¿Y la señora? …Perdón, me confundí de persona. Con tanta ronda uno ya no sabe a quién saludó. Este laburo, a veces…'
          : 'Bien. Este laburo, a veces… nada. Saludos a la señora.',
        pista: ya('benitez') ? 'Benítez volvió a nombrar "a la señora". Después dijo que se confundió de persona.' : PISTAS_N1.benitez,
        parcial: 'Benítez vino a pie. Dijo que la patrulla hacía una ronda de rutina.', mal: 'Mmm. No es lo que pedí. Anotado.' },
      // 7. Don Ramón vuelve: la rutina sigue, pero contó las vueltas del patrullero
      { id: 'lobo', clave: 'ramon2', nombre: 'Don Ramón', pedido: { carne: 1 }, paciencia: 90,
        hola: 'Otra vez yo. Me quedé con hambre.', pide: 'Una de carne más. La última, lo juro.',
        gracias: 'El patrullero dio tres vueltas a la manzana. Yo las conté desde el balcón. Antes no pasaba nunca.', pista: 'Don Ramón contó tres vueltas del patrullero a la manzana. "Antes no pasaba nunca."',
        mal: 'Esto no es carne, pibe.' },
    ],
    patrulla: {
      sergio: 'Seguí con lo tuyo. Pasan seguido.',
      mirar: 'No la mires tanto. Si la mirás, te mira.',
    },
    cierre: ['Sergio, contando la caja: "Antes no pasaban tanto." Lo dijo para él, no para mí.', 'Volví al hotel por la vereda de enfrente. No pasó ningún auto.'],
    notaCierre: 'Sergio: "antes no pasaban tanto". Hoy me dijo que pasan seguido.',
    fin: 'Sobreviviste a la segunda noche.',
  };
}

// ---------- Noche 3 — «Las huellas del pasado» ----------
// De los rumores a la primera evidencia: Zahir (el cuervo) trae objetos para cambiar y entre ellos hay una foto vieja donde está ella.
// La foto es una evidencia, no una explicación: nadie dice quiénes son los otros ni qué lugar es.
export function noche3(e) {
  const ya = (k) => e[k] === 'completa';
  return {
    titulo: 'NOCHE 3',
    entrada: ['Noche 3. Las huellas del pasado.', 'Llovió toda la tarde. La vereda seguía mojada cuando llegué.'],
    sergio: ['Llegaste. Con la lluvia la gente sale tarde, pero sale.', 'Y si alguien te ofrece algo por la ventanilla que no sea plata… no es asunto mío.'],
    clientes: [
      // 1. rutina: anoche no pasó la patrulla (no se repite el acontecimiento: se nota su ausencia)
      { id: 'lobo', clave: 'ramon', nombre: 'Don Ramón', pedido: { carne: 3 }, paciencia: 95,
        hola: 'Buenas, pibe. ¿Viste que hoy no pasó ni un patrullero? Ni uno.', pide: 'Tres de carne. Hoy somos más en casa.',
        gracias: 'Cuando no pasan es peor. Uno se queda esperando el ruido.', pista: 'Don Ramón: hoy no pasó ningún patrullero. "Cuando no pasan es peor."',
        parcial: 'Don Ramón notó que hoy no pasó ningún patrullero.', mal: 'Pibe, esto no es carne. Bueno, dejá.' },
      // 2. Erica (la gata de los rumores): el cuervo anda vendiendo cosas de una casa que vaciaron
      { id: 'erica', clave: 'erica', nombre: 'Erica', pedido: { cebolla: 2, lima: 1 }, paciencia: 80,
        hola: '¿Te enteraste? Vaciaron una casa vieja, del otro lado de la vía. Y el cuervo ese anda vendiendo lo que había adentro.',
        oir: 'Erica: vaciaron una casa vieja del otro lado de la vía. Zahir vende lo que había adentro.',
        pide: 'Dos de cebolla y una lima. No le compres nada a ese, ¿eh? Trae mala suerte.',
        gracias: ya('erica') ? 'La chica del 12… ya ni me acuerdo qué te conté. Yo cuento tantas cosas, querido.'
          : 'Mmm, ricas. ¿Sabés que en el 12 paraba una chica muy fina? Se fue sin pagar. No te olvides de pagar vos.',
        pista: ya('erica') ? 'Erica dice que ya no se acuerda qué me contó de la chica del 12. O no quiere acordarse.' : PISTAS_N1.erica,
        mal: 'Esto no es lo que pedí. Se lo voy a comentar a Sergio.' },
      // 3. Lucho: el ruido del horno vuelve, pero en un sueño (no se aclara si es algo más)
      { id: 'benitez', clave: 'lucho', nombre: 'Lucho', pedido: { jyq: 2, naranja: 1 }, paciencia: 80,
        hola: 'Hola. Perdón, estoy medio dormido. Soñé feo.', pide: 'Dos de jamón y queso y una de naranja… si no es molestia.',
        gracias: ya('lucho') ? 'Soñé con el ruido ese, el del horno de acá. Pero en el sueño el horno estaba apagado. Qué tontería, ¿no?'
          : 'Gracias. Cuidate, eh. Dicen que anda alguien raro de noche. Yo hasta lo sueño.',
        pista: ya('lucho') ? 'Lucho soñó con el ruido del horno del local. En el sueño, el horno estaba apagado.' : PISTAS_N1.lucho,
        parcial: 'Lucho dice que soñó feo.', mal: 'Ah… esto no era. No importa.' },
      // 4. Zahir (el cuervo): trae objetos para cambiar. Entre ellos, la foto.
      { id: 'cuervo-ia', clave: 'zahir', nombre: 'Zahir', evento: 'objetos', pedido: { verdura: 2, cerveza: 1 }, paciencia: 110,
        hola: e.zahir ? 'Psst. Hoy no vengo a comer nomás. Traje cosas. ¿Querés ver?' : 'Psst. Vos, el nuevo. Traje cosas lindas. ¿Querés ver?',
        pide: 'Dos de verdura y una cerveza.',
        gracias: ya('zahir') ? 'Lo de la carne sigue en pie, ¿eh? Hoy traje otras cosas.' : 'Te debo una. Si algún día estas te dejan con hambre… yo tengo carne de verdad, de la que acá no se vende.',
        pista: ya('zahir') ? null : 'Zahir vende "carne de verdad, de la que acá no se vende". Sabe lo que soy.',
        parcial: 'Zahir trajo cosas para vender.', mal: '¿Me estás cargando? Esto no es lo mío.',
        // lo que trae (solo la foto importa; lo demás es cachivache)
        objetos: [
          { k: 'reloj', nombre: 'Reloj de bolsillo', dice: 'Anda, pero atrasa una hora. Como todos acá.' },
          { k: 'encendedor', nombre: 'Encendedor de lata', dice: 'Sin gas. Pero es lindo, ¿no?' },
          { k: 'foto', nombre: 'Foto vieja' },
        ],
        sobreFoto: 'Esa salió de la casa esa. No sé quiénes son. Nadie sabe quién es nadie en las fotos viejas.',
        mirala: '¿La conocés?', respuesta: 'No. Me pareció alguien.', mirala2: 'A todos nos parece alguien.',
        trato: 'Te la cambio por el pedido de hoy: no me cobrás y es tuya.', aceptar: 'Trato hecho. Las cosas viejas buscan dueño.',
        rechazar: 'Como quieras. Mañana ya no la tengo.', ahoraNo: 'Como quieras. Dos de verdura y una cerveza, entonces.' },
      // 5. Ernesto: si le mostrás la foto, mira el cartel como si lo conociera… y cambia de tema
      { id: 'ernesto', clave: 'ernesto', nombre: 'Ernesto', evento: 'mostrarFoto', pedido: { verdura: 1, cola: 1 }, paciencia: 85,
        hola: ya('ernesto') ? 'Buenas. Usted no me pregunta nada. Me gusta eso.' : 'Buenas. El otro día no le terminé de contar lo de la cierva.',
        pide: 'Una de verdura y una cola.',
        reaccion: 'Ese cartel roto… Yo pasaba por ahí de chico. O no. Ya no sé. Guárdela, ¿quiere?',
        notaReaccion: 'Ernesto miró el cartel de la foto como si lo conociera. Después dijo que ya no se acuerda.',
        gracias: ya('ernesto') ? 'Gracias. Hoy no vi nada. Y si vi, no me acuerdo.'
          : 'Una cierva de pollera rosa. La vi subir a un auto de la Patrulla. Yo no le dije nada, ¿eh?',
        pista: ya('ernesto') ? null : PISTAS_N1.ernesto,
        parcial: 'Ernesto quiso terminar de contarme lo de la cierva.', mal: 'No era esto. Qué raro está usted hoy.' },
      // 6. Benítez: pide ver las manos; si la foto asoma del delantal, la nota (sin acusar a nadie)
      { id: 'perro-ia', clave: 'benitez', nombre: 'Comisario Benítez', evento: 'delantal', pedido: { jyq: 2, agua: 1 }, paciencia: 80,
        hola: 'Buenas. Las manos sobre el mostrador, por favor. Costumbre.', pide: 'Dos de jamón y queso y un agua.',
        delantal: 'Bien. ¿Y eso que le asoma del delantal?',
        excusas: [['Un recibo de la distribuidora', 'Ajá. Guárdelo bien, que con la lluvia se moja.'], ['Una foto vieja', 'Ajá. Las fotos viejas se pegan entre ellas. Cuídela.']],
        gracias: ya('benitez') ? 'Gracias. Hoy no hago ronda. Me dieron el día… o me lo sacaron. Con este laburo uno no sabe.'
          : 'Bien. Este laburo, a veces… nada. Saludos a la señora.',
        pista: ya('benitez') ? 'Benítez hoy no hace ronda: "me dieron el día… o me lo sacaron".' : PISTAS_N1.benitez,
        parcial: 'Benítez me pidió las manos sobre el mostrador.', mal: 'Mmm. No es lo que pedí. Anotado.' },
      // 7. Don Ramón vuelve: si tenés la foto encima, te nota raro
      { id: 'lobo', clave: 'ramon2', nombre: 'Don Ramón', pedido: { carne: 1 }, paciencia: 90,
        hola: 'Otra vez yo. Me quedé con hambre.', pide: 'Una de carne más. La última, lo juro.',
        gracias: 'Hasta mañana, pibe. Cerrá bien, que hoy está todo muy callado.', graciasFoto: '¿Qué te pasa, pibe? Tenés cara de haber visto un fantasma.',
        mal: 'Esto no es carne, pibe.' },
    ],
    // el cierre depende de qué pasó con la foto: 'tiene' | 'vista' (la vio y no se la quedó) | undefined (no quiso mirar)
    cierre: (foto) => foto === 'tiene'
      ? ['Sergio no dijo nada al cerrar. Contó la caja dos veces.', 'En el cuarto 12 saqué la foto del delantal y la miré con la luz del velador.', 'Era ella. No sé con quiénes estaba, ni dónde. Ni cuándo.']
      : foto === 'vista'
        ? ['Sergio no dijo nada al cerrar. Contó la caja dos veces.', 'En el cuarto 12 no pude dormir.', 'La foto de Zahir era de ella. Y la dejé ir.']
        : ['Sergio no dijo nada al cerrar. Contó la caja dos veces.', 'En el cuarto 12 pensé en las cosas que traía Zahir.', 'Cosas de una casa vacía. No quise mirarlas.'],
    notasCierre: (foto) => foto === 'tiene'
      ? ['FOTO VIEJA: ella, con otras personas frente a un portón. No reconozco a nadie más. Un cartel roto dice «…ATORIO».',
         'Atrás, escrito a mano: «Los de siempre, frente al…». Lo demás se lo llevó el agua.',
         '¿Quiénes eran «los de siempre»? ¿Y por qué ella estaba con ellos?']
      : foto === 'vista'
        ? ['Zahir tenía una foto vieja donde aparece ella, con otras personas, frente a un portón. No me la quedé.', '¿Quiénes eran los otros?']
        : ['Zahir vende cosas de una casa que vaciaron. No quise mirar.'],
    fin: 'Sobreviviste a la tercera noche.',
  };
}

// ---------- Noche 4 — «El registro» ----------
// Zahir trae un aviso viejo, roto y borroneado: se lee que algo suspendió sus actividades y que trasladaron al personal.
// No se dice qué institución era, ni cuándo, ni quién la cerró, ni a dónde llevaron a la gente.
// x.mostroFoto: en la noche 3 el protagonista le mostró la foto a Ernesto (se sabe por su nota en el cuaderno).
export function noche4(e, x = {}) {
  const ya = (k) => e[k] === 'completa';
  return {
    titulo: 'NOCHE 4',
    entrada: ['Noche 4. El registro.', 'El barrio estaba más callado que nunca. No pasaba ni un auto.'],
    sergio: ['Llegaste. Dicen que hoy es una noche tranquila. Ojalá.', 'Cociná y atendé. Lo de siempre.'],
    balanceAntes: true,   // primero el balance, después el cierre narrativo
    clientes: [
      // 1. Don Ramón: hace días que no ve un patrullero (la ausencia empieza a llamar la atención)
      { id: 'lobo', clave: 'ramon', nombre: 'Don Ramón', pedido: { carne: 3 }, paciencia: 95,
        hola: 'Buenas, pibe. ¿Vos viste algún patrullero estos días? Yo hace días que no veo uno.', pide: 'Tres de carne, como siempre.',
        gracias: 'Antes me molestaba el ruido del motor. Ahora me molesta que no esté.', pista: 'Don Ramón hace días que no ve pasar un patrullero. "Ahora me molesta que no esté."',
        parcial: 'Don Ramón hace días que no ve pasar un patrullero.', mal: 'Pibe, esto no es carne. Bueno, dejá.' },
      // 2. Lucho: volvió a escuchar el ruido, con el horno apagado. Mientras está en la ventanilla, suena algo atrás del local.
      { id: 'benitez', clave: 'lucho', nombre: 'Lucho', evento: 'ruido', pedido: { jyq: 2, naranja: 1 }, paciencia: 85,
        hola: 'Hola… Perdón, no dormí nada. Anoche volví a escuchar el ruido ese.', pide: 'Dos de jamón y queso y una de naranja… si no es molestia.',
        gracias: ya('lucho') ? 'Era igual al ruido del horno de acá. Pero el horno estaba apagado. Yo lo vi apagado.'
          : 'Dicen que anda alguien raro de noche. Y anoche escuché un ruido como el del horno de acá… con el horno apagado.',
        pista: ya('lucho') ? 'Lucho volvió a escuchar el ruido, igual al del horno. Dice que el horno estaba apagado.'
          : 'Lucho: "anda alguien raro de noche". Y escuchó un ruido como el del horno, con el horno apagado.',
        parcial: 'Lucho dice que volvió a escuchar un ruido.', mal: 'Ah… esto no era. No importa, me voy.',
        ruido: { pregunta: '¿Escuchaste eso?', responde: '¿Qué cosa? No, nada. Será la heladera. Las heladeras hacen ruido, ¿no?', sigue: 'Seguir atendiendo',
          nota: 'Sonó un golpe atrás del local. El horno estaba apagado.', notaHorno: 'Sonó un golpe atrás del local. No venía del horno.', notaPregunta: 'Le pregunté a Lucho si escuchó el golpe. Dijo que no, que "será la heladera".' } },
      // 3. Erica: papeles viejos que circulan (mezcla lo que oyó con lo que ella cree)
      { id: 'erica', clave: 'erica', nombre: 'Erica', pedido: { cebolla: 2, lima: 1 }, paciencia: 80,
        hola: '¿Sabés que andan circulando papeles viejos? Cartas, recibos, cosas de gente que ya no está. Para mí que alguien está vaciando un sótano. O escondiendo algo, que es lo mismo.',
        oir: 'Erica: andan circulando papeles viejos por el pueblo. Ella cree que alguien "está vaciando un sótano".',
        pide: 'Dos de cebolla y una lima. Y vos no juntes papeles, que traen polvo y problemas.',
        gracias: ya('erica') ? 'Ricas. No le cuentes a nadie lo que te dije, ¿eh? Yo no digo nada.'
          : 'Mmm, ricas. ¿Sabés que en el 12 paraba una chica muy fina? Se fue sin pagar. No te olvides de pagar vos, querido.',
        pista: ya('erica') ? null : 'Erica: en el cuarto 12 paraba "una chica muy fina" que se fue sin pagar.',
        mal: 'Esto no es lo que pedí. Se lo voy a comentar a Sergio.' },
      // 4. Zahir: el papel viejo (gratis: no cuesta plata ni cambia el balance)
      { id: 'cuervo-ia', clave: 'zahir', nombre: 'Zahir', evento: 'documento', pedido: { verdura: 2, cerveza: 1 }, paciencia: 110,
        hola: 'Mirá lo que apareció entre unos papeles viejos. No sé de qué será.',
        pregunta: '¿De dónde lo sacaste?', respuesta: 'De un lote de cosas. Venía todo mezclado. Si te interesa, llevátelo.',
        ahoraNo: 'Como quieras. Dos de verdura y una cerveza, entonces.', guardar: 'Llevátelo. A mí no me sirve.', dejar: 'Como quieras. Lo uso para envolver.',
        pide: 'Dos de verdura y una cerveza.',
        gracias: ya('zahir') ? 'Gracias. Si aparece algo más entre los papeles, te aviso. O no.' : 'Te debo una. Si algún día estas te dejan con hambre… yo tengo carne de verdad, de la que acá no se vende.',
        pista: ya('zahir') ? null : 'Zahir vende "carne de verdad, de la que acá no se vende". Sabe lo que soy.',
        mal: '¿Me estás cargando? Esto no es lo mío.' },
      // 5. Ernesto: un recuerdo de chico, con huecos
      { id: 'ernesto', clave: 'ernesto4', nombre: 'Ernesto', pedido: { verdura: 1, cola: 1 }, paciencia: 85,
        hola: x.mostroFoto ? 'Buenas. Lo de su foto me quedó dando vueltas. O no. No sé.' : 'Buenas. Hoy me acordé de algo de cuando era chico.',
        pide: 'Una de verdura y una cola.',
        gracias: (x.mostroFoto ? 'Capaz era ese lugar, capaz no. ' : '') + 'Había un lugar donde gente entraba y salía todo el tiempo. Después… no sé. Un día dejó de haber movimiento.',
        pista: 'Ernesto recuerda un lugar de cuando era chico: gente que entraba y salía, hasta que un día dejó de haber movimiento. No sabe bien dónde era.',
        parcial: 'Ernesto dice que se acordó de algo de cuando era chico.', mal: 'No era esto. Hoy tengo la cabeza en otro lado.' },
      // 6. Benítez: cotidiano, pero incómodo. Si tenés el papel, podés mostrárselo.
      { id: 'perro-ia', clave: 'benitez', nombre: 'Comisario Benítez', evento: 'mostrarDoc', pedido: { jyq: 2, agua: 1 }, paciencia: 80,
        hola: 'Buenas. Qué tranquilo está todo, ¿no? Cuando está así de tranquilo a uno le dan ganas de preguntar cosas. Mejor no.',
        pide: 'Dos de jamón y queso y un agua.',
        verDoc: '¿Y esto de dónde salió? …Papeles viejos. Hay muchos dando vueltas. Yo que usted no juntaría basura.',
        notaDoc: 'Le mostré el aviso a Benítez. Preguntó de dónde salió y dijo que "hay muchos papeles viejos dando vueltas".',
        gracias: ya('benitez') ? 'Gracias. Que descanse. Si puede.' : 'Bien. Este laburo, a veces… nada. Saludos a la señora.',
        pista: ya('benitez') ? 'Benítez: cuando todo está tranquilo "dan ganas de preguntar cosas. Mejor no."' : 'Benítez me mandó saludos "a la señora". Nunca le dije que estoy casado.',
        parcial: 'Benítez dijo que está todo muy tranquilo.', mal: 'Mmm. No es lo que pedí. Anotado.' },
      // 7. Don Ramón: última visita
      { id: 'lobo', clave: 'ramon2', nombre: 'Don Ramón', pedido: { carne: 1 }, paciencia: 90,
        hola: 'Otra vez yo. Qué calma, che. Ni los perros ladran.', pide: 'Una de carne. La última.',
        gracias: 'En este barrio, cuando está todo así de quieto, es porque alguien está mirando. Cerrá bien, pibe.',
        pista: 'Don Ramón: "cuando está todo así de quieto, es porque alguien está mirando".', mal: 'Esto no es carne, pibe.' },
    ],
    // el aviso: lo único que se lee (el resto está roto, borroneado o manchado)
    documento: { titulo: 'AVISO', fragmentos: ['…suspensión de actividades…', '…personal trasladado…'],
      notas: ['DOCUMENTO ANTIGUO: un aviso viejo que trajo Zahir. El nombre del lugar está borrado; solo se lee el final: «…atorio». No tiene fecha legible.',
        'Fragmento: «…suspensión de actividades…».', 'Fragmento: «…personal trasladado…».', '¿Qué lugar era? ¿Por qué dejó de funcionar?'],
      conFoto: 'El cartel de la foto terminaba igual. O me parece.' },
    cierre: (foto, doc) => doc === 'tiene'
      ? [foto === 'tiene' ? 'El cartel de la foto terminaba igual. No sé si es el mismo lugar. Pero alguien cerró aquello… y se llevó a las personas que trabajaban ahí.'
        : 'Un lugar que dejó de funcionar. Personas trasladadas. No sé qué pasó ahí, pero alguien se ocupó de que quedara atrás.']
        .concat(foto ? ['¿Y ella qué estaba haciendo allí?'] : [])
      : ['Cada vez encuentro más preguntas y menos respuestas.'],
    notasCierre: (foto, doc) => (doc === 'tiene' && foto ? ['¿Y ella qué estaba haciendo allí?'] : []),
    fin: 'Sobreviviste a la cuarta noche.',
  };
}

// ---------- Noche 5 — «A oscuras» ----------
// Se corta la luz en toda la cuadra. Sin luz, las empanadas de la vitrina se reconocen solo por el repulgue (cada sabor tiene el suyo).
// En la oscuridad pasa por la vereda una figura que parece una cierva con pollera. No se sabe quién es ni si estuvo ahí de verdad.
// x: lo que dejaron las noches anteriores (objetos, decisiones) para variar lo que dicen.
export const REPULGUES = {   // la "clave" de la casa: Sergio la explica al empezar y queda en el cuaderno
  carne: { n: 'trenzado', d: 'borde trenzado' },
  jyq: { n: 'tenedor', d: 'marcas de tenedor' },
  cebolla: { n: 'piquitos', d: 'tres piquitos' },
  verdura: { n: 'liso', d: 'borde liso, doblado' },
};
export function noche5(e, x = {}) {
  const ya = (k) => e[k] === 'completa';
  return {
    titulo: 'NOCHE 5',
    entrada: ['Noche 5. A oscuras.', 'Las luces del barrio titilaban desde la tarde. En el hotel, el foco del pasillo se apagaba y se prendía solo.'],
    sergio: ['Llegaste. Si se corta la luz —y en esta cuadra se corta— no te quedes duro.',
      'Las empanadas de la casa se reconocen por el repulgue: la de carne, trenzado. Jamón y queso, con marcas de tenedor. Cebolla, tres piquitos. Verdura, el borde liso.',
      'Te lo dejo anotado. A oscuras, el repulgue no miente.'],
    notaInicio: 'Repulgues de la casa: carne = trenzado · jamón y queso = marcas de tenedor · cebolla y queso = tres piquitos · verdura = borde liso doblado.',
    balanceAntes: true,
    apagonDespues: 'ernesto5',   // la luz se corta cuando se va este cliente…
    luzVuelveDespues: 'benitez5', // …y vuelve cuando se va este otro
    clientes: [
      // 1. Don Ramón: la luz titila; la cuadra "se corta seguido"
      { id: 'lobo', clave: 'ramon5', nombre: 'Don Ramón', pedido: { carne: 3 }, paciencia: 95,
        hola: 'Buenas, pibe. ¿Viste cómo titila todo? Esta cuadra se corta seguido.', pide: 'Tres de carne. Antes de que se corte, si puede ser.',
        gracias: 'Tené una vela a mano. Cuando se corta acá, se corta largo.', pista: 'Don Ramón: "cuando se corta acá, se corta largo".',
        mal: 'Pibe, esto no es carne. Bueno, dejá.' },
      // 2. Ernesto: le falta una hoja de la libreta (la de "esa noche")
      { id: 'ernesto', clave: 'ernesto5', recupera: x.ernestoRecuerdo ? null : 'ernesto4', notaRecupera: x.ernestoRecuerdo ? null : 'Ernesto recuerda un lugar de cuando era chico: gente que entraba y salía, hasta que un día dejó de haber movimiento. No sabe bien dónde era.', nombre: 'Ernesto', pedido: { verdura: 1, cola: 1 }, paciencia: 85,
        hola: x.ernestoRecuerdo ? 'Buenas. Lo del lugar que le conté… sigo sin acordarme bien. Lo tenía anotado.' : 'Buenas. Tengo la cabeza en otro lado: perdí una hoja de mi libreta.',
        pide: 'Una de verdura y una cola.',
        gracias: (x.ernestoRecuerdo ? '' : 'De chico conocí un lugar donde la gente entraba y salía todo el tiempo. Un día dejó de haber movimiento. ')
          + 'Tenía todo anotado en la libreta. Falta justo una hoja: la de esa noche. Yo no la arranqué. O no me acuerdo de haberla arrancado.',
        pista: 'A Ernesto le falta una hoja de la libreta: "la de esa noche". Dice que él no la arrancó, o que no se acuerda.',
        parcial: 'Ernesto dice que perdió una hoja de su libreta.', mal: 'No era esto. Hoy ando perdido.' },
      // 3. Lucho (a oscuras): en la oscuridad "se huele más"
      { id: 'benitez', clave: 'lucho5', recupera: ya('lucho') ? null : 'lucho', notaRecupera: ya('lucho') ? null : PISTAS_N1.lucho, nombre: 'Lucho', pedido: { jyq: 2, naranja: 1 }, paciencia: 85,
        hola: '¿Hay alguien? ¡Ay! Perdón, no lo veía. Qué oscuro está todo.', pide: 'Dos de jamón y queso y una de naranja… si encuentra.',
        gracias: (ya('lucho') ? '' : 'Dicen que anda alguien raro de noche, ¿sabía? ')
          + 'Perdón que se lo diga… en la oscuridad se huele más. Usted huele a remedio. Como olían los de batita blanca, cuando yo era chico.',
        pista: 'Lucho, a oscuras: huelo "a remedio, como los de batita blanca" de cuando él era chico.',
        parcial: 'Lucho vino a oscuras. Dice que en la oscuridad se huele más.', mal: 'Ay, no era esto… no importa, con esta oscuridad…' },
      // 4. Zahir: vende velas (decisión: comprar o no). Si quedó la foto sin llevar en la noche 3, todavía la tiene.
      { id: 'cuervo-ia', clave: 'zahir5', nombre: 'Zahir', evento: 'vela', pedido: { verdura: 2, cerveza: 1 }, paciencia: 110,
        hola: 'Psst. Apagón: el mejor momento para hacer negocios. ¿Querés una vela? Con eso leés los cartelitos de la vitrina.',
        precioVela: x.zahirDebe ? 0 : 1500,
        ofertaVela: x.zahirDebe ? 'Esta va por la que te debía. Gratis.' : 'Mil quinientos. Con luz se trabaja mejor, ¿no?',
        fotoVieja: x.fotoVista ? '¿Te acordás de la foto vieja que no quisiste? Nadie la compró. Si la querés, te la cambio por el pedido.' : null,
        pide: 'Dos de verdura y una cerveza. Si encontrás algo en esa oscuridad.',
        gracias: 'En el apagón todos se mueven. Yo, mis cosas. Otros, otras cosas. Fijate quién pasa por la vereda.',
        pista: 'Zahir: "en el apagón todos se mueven. Fijate quién pasa por la vereda".',
        parcial: 'Zahir vino a vender velas en el apagón.', mal: '¿Me estás cargando? A oscuras hasta yo me equivoco, pero esto…' },
      // 5. Erica: el rumor de la cierva que anda por la vía cuando se corta la luz
      { id: 'erica', clave: 'erica5', nombre: 'Erica', pedido: { cebolla: 2, lima: 1 }, paciencia: 80, evento: 'figuraDespues',
        hola: '¡Ay, qué susto! Con este apagón cualquiera parece un fantasma. ¿Sabés lo que dicen?', pide: 'Dos de cebolla y una lima. Y escuchá.',
        gracias: 'Dicen que cuando se corta la luz anda una cierva por la vía. Con pollera, como antes. Yo no la vi, ¿eh? Me lo contaron. Bah, lo cuento yo.',
        pista: 'Erica: dicen que cuando se corta la luz "anda una cierva por la vía, con pollera". Ella no la vio.',
        parcial: 'Erica dice que cuando se corta la luz pasan cosas por la vía.', mal: 'Esto no es lo que pedí. A oscuras te aprovechás, querido.' },
      // 6. Benítez, con linterna: "ella también le tenía miedo a la oscuridad"
      { id: 'perro-ia', clave: 'benitez5', recupera: ya('benitez') ? null : 'benitez', notaRecupera: ya('benitez') ? null : PISTAS_N1.benitez, nombre: 'Comisario Benítez', evento: 'linterna', pedido: { jyq: 2, agua: 1 }, paciencia: 80,
        hola: 'Buenas. Se cortó toda la cuadra; estoy recorriendo. ¿Todo bien acá? Las manos donde las vea, por favor.',
        pide: 'Dos de jamón y queso y un agua. Lo que encuentre.',
        siLlamo: 'Me dijeron que alguien gritó en la vereda. ¿Usted vio algo?',
        respuestas: [['No vi nada', 'Mejor. Con apagón la gente ve cosas.'], ['Pasó alguien por la vereda', '…¿Por dónde fue? No. No me diga. Con apagón la gente ve cosas.']],
        siDoc: '¿Todavía tiene ese papel viejo? Tírelo. Hay cosas que se guardan solas.',
        gracias: (ya('benitez') ? '' : 'Saludos a la señora. ') + 'Ella también le tenía miedo a la oscuridad. …Mi señora, digo. No importa. Buenas noches.',
        pista: 'Benítez, con la linterna: "ella también le tenía miedo a la oscuridad". Después dijo "mi señora".',
        parcial: 'Benítez recorrió la cuadra a oscuras con una linterna.', mal: 'Mmm. A oscuras se equivoca cualquiera. Anotado igual.' },
      // 7. Don Ramón vuelve con la luz: la última vez que se cortó así
      { id: 'lobo', clave: 'ramon5b', nombre: 'Don Ramón', pedido: { carne: 1 }, paciencia: 90,
        hola: 'Volvió la luz, pibe. Menos mal. Una de carne para el susto.', pide: 'Una de carne. La última, en serio.',
        gracias: 'La última vez que se cortó así, toda la cuadra, yo era chico. Esa misma semana empezaron a pasar los patrulleros. Antes no pasaban.',
        pista: 'Don Ramón: la última vez que se cortó así toda la cuadra, él era chico; esa semana "empezaron a pasar los patrulleros".',
        mal: 'Esto no es carne, pibe.' },
    ],
    figura: {
      aviso: 'Alguien pasa por la vereda, despacio.',
      llamar: '«¿Sos vos?»', callar: 'Quedarse callado',
      notaLlamo: 'En el apagón pasó una figura por la vereda: parecía una cierva con pollera. Le pregunté "¿sos vos?". Se frenó, no se dio vuelta y siguió.',
      notaCallo: 'En el apagón pasó una figura por la vereda: parecía una cierva con pollera. No la llamé.',
    },
    cierre: (f, doc, d) => [
      'Sergio, contando la caja: "La noche que se fue el chico de antes también se cortó la luz."',
      d.llamoFigura ? 'Le pregunté si era ella. No se dio vuelta. No sé si quería que se diera vuelta.' : 'No la llamé. Si era ella, la dejé pasar. Si no era, tampoco quería saberlo.',
      'Volví al hotel con las manos oliendo a remedio. Hasta hoy no lo había notado.',
    ],
    notasCierre: (f, doc, d) => ['Sergio: "la noche que se fue el chico de antes también se cortó la luz".', '¿A qué huelo? ¿Desde cuándo?'],
    fin: 'Sobreviviste a la quinta noche.',
  };
}
