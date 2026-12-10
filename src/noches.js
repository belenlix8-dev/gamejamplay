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
