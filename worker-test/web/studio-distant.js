'use strict';
/* QR encoder from qrcode-terminal.

                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS

   APPENDIX: How to apply the Apache License to your work.

      To apply the Apache License to your work, attach the following
      boilerplate notice, with the fields enclosed by brackets "[]"
      replaced with your own identifying information. (Don't include
      the brackets!)  The text should be enclosed in the appropriate
      comment syntax for the file format. We also recommend that a
      file or class name and description of purpose be included on the
      same "printed page" as the copyright notice for easier
      identification within third-party archives.

   Copyright [yyyy] [name of copyright owner]

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.

==============================================================
This product also include the following software:
==============================================================

 QRCode for JavaScript

 Copyright (c) 2009 Kazuhiko Arase

 URL: http://www.d-project.com/

 Licensed under the MIT license:
   http://www.opensource.org/licenses/mit-license.php

 The word "QR Code" is registered trademark of
 DENSO WAVE INCORPORATED
   http://www.denso-wave.com/qrcode/faqpatent-e.html

Located in ./vendor/QRCode
- project has been modified to work in Node and some refactoring was done for code cleanup

*/
const studioQR = (() => {
  const modules = {
"./QR8bitByte": function(module, require) {
var QRMode = require('./QRMode');

function QR8bitByte(data) {
	this.mode = QRMode.MODE_8BIT_BYTE;
	this.data = data;
}

QR8bitByte.prototype = {

	getLength : function() {
		return this.data.length;
	},

	write : function(buffer) {
		for (var i = 0; i < this.data.length; i++) {
			// not JIS ...
			buffer.put(this.data.charCodeAt(i), 8);
		}
	}
};

module.exports = QR8bitByte;

},
"./QRBitBuffer": function(module, require) {
function QRBitBuffer() {
	this.buffer = [];
	this.length = 0;
}

QRBitBuffer.prototype = {

	get : function(index) {
		var bufIndex = Math.floor(index / 8);
		return ( (this.buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
	},

	put : function(num, length) {
		for (var i = 0; i < length; i++) {
			this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
		}
	},

	getLengthInBits : function() {
		return this.length;
	},

	putBit : function(bit) {

		var bufIndex = Math.floor(this.length / 8);
		if (this.buffer.length <= bufIndex) {
			this.buffer.push(0);
		}

		if (bit) {
			this.buffer[bufIndex] |= (0x80 >>> (this.length % 8) );
		}

		this.length++;
	}
};

module.exports = QRBitBuffer;

},
"./QRErrorCorrectLevel": function(module, require) {
module.exports = {
	L : 1,
	M : 0,
	Q : 3,
	H : 2
};


},
"./QRMaskPattern": function(module, require) {
module.exports = {
	PATTERN000 : 0,
	PATTERN001 : 1,
	PATTERN010 : 2,
	PATTERN011 : 3,
	PATTERN100 : 4,
	PATTERN101 : 5,
	PATTERN110 : 6,
	PATTERN111 : 7
};

},
"./QRMath": function(module, require) {
var QRMath = {

	glog : function(n) {

		if (n < 1) {
			throw new Error("glog(" + n + ")");
		}

		return QRMath.LOG_TABLE[n];
	},

	gexp : function(n) {

		while (n < 0) {
			n += 255;
		}

		while (n >= 256) {
			n -= 255;
		}

		return QRMath.EXP_TABLE[n];
	},

	EXP_TABLE : new Array(256),

	LOG_TABLE : new Array(256)

};

for (var i = 0; i < 8; i++) {
	QRMath.EXP_TABLE[i] = 1 << i;
}
for (var i = 8; i < 256; i++) {
	QRMath.EXP_TABLE[i] = QRMath.EXP_TABLE[i - 4]
		^ QRMath.EXP_TABLE[i - 5]
		^ QRMath.EXP_TABLE[i - 6]
		^ QRMath.EXP_TABLE[i - 8];
}
for (var i = 0; i < 255; i++) {
	QRMath.LOG_TABLE[QRMath.EXP_TABLE[i] ] = i;
}

module.exports = QRMath;

},
"./QRMode": function(module, require) {
module.exports = {
    MODE_NUMBER :       1 << 0,
    MODE_ALPHA_NUM :    1 << 1,
    MODE_8BIT_BYTE :    1 << 2,
    MODE_KANJI :        1 << 3
};

},
"./QRPolynomial": function(module, require) {
var QRMath = require('./QRMath');

function QRPolynomial(num, shift) {
	if (num.length === undefined) {
		throw new Error(num.length + "/" + shift);
	}

	var offset = 0;

	while (offset < num.length && num[offset] === 0) {
		offset++;
	}

	this.num = new Array(num.length - offset + shift);
	for (var i = 0; i < num.length - offset; i++) {
		this.num[i] = num[i + offset];
	}
}

QRPolynomial.prototype = {

	get : function(index) {
		return this.num[index];
	},

	getLength : function() {
		return this.num.length;
	},

	multiply : function(e) {

		var num = new Array(this.getLength() + e.getLength() - 1);

		for (var i = 0; i < this.getLength(); i++) {
			for (var j = 0; j < e.getLength(); j++) {
				num[i + j] ^= QRMath.gexp(QRMath.glog(this.get(i) ) + QRMath.glog(e.get(j) ) );
			}
		}

		return new QRPolynomial(num, 0);
	},

	mod : function(e) {

		if (this.getLength() - e.getLength() < 0) {
			return this;
		}

		var ratio = QRMath.glog(this.get(0) ) - QRMath.glog(e.get(0) );

		var num = new Array(this.getLength() );

		for (var i = 0; i < this.getLength(); i++) {
			num[i] = this.get(i);
		}

		for (var x = 0; x < e.getLength(); x++) {
			num[x] ^= QRMath.gexp(QRMath.glog(e.get(x) ) + ratio);
		}

		// recursive call
		return new QRPolynomial(num, 0).mod(e);
	}
};

module.exports = QRPolynomial;

},
"./QRRSBlock": function(module, require) {
var QRErrorCorrectLevel = require('./QRErrorCorrectLevel');

function QRRSBlock(totalCount, dataCount) {
	this.totalCount = totalCount;
	this.dataCount  = dataCount;
}

QRRSBlock.RS_BLOCK_TABLE = [

	// L
	// M
	// Q
	// H

	// 1
	[1, 26, 19],
	[1, 26, 16],
	[1, 26, 13],
	[1, 26, 9],

	// 2
	[1, 44, 34],
	[1, 44, 28],
	[1, 44, 22],
	[1, 44, 16],

	// 3
	[1, 70, 55],
	[1, 70, 44],
	[2, 35, 17],
	[2, 35, 13],

	// 4
	[1, 100, 80],
	[2, 50, 32],
	[2, 50, 24],
	[4, 25, 9],

	// 5
	[1, 134, 108],
	[2, 67, 43],
	[2, 33, 15, 2, 34, 16],
	[2, 33, 11, 2, 34, 12],

	// 6
	[2, 86, 68],
	[4, 43, 27],
	[4, 43, 19],
	[4, 43, 15],

	// 7
	[2, 98, 78],
	[4, 49, 31],
	[2, 32, 14, 4, 33, 15],
	[4, 39, 13, 1, 40, 14],

	// 8
	[2, 121, 97],
	[2, 60, 38, 2, 61, 39],
	[4, 40, 18, 2, 41, 19],
	[4, 40, 14, 2, 41, 15],

	// 9
	[2, 146, 116],
	[3, 58, 36, 2, 59, 37],
	[4, 36, 16, 4, 37, 17],
	[4, 36, 12, 4, 37, 13],

	// 10
	[2, 86, 68, 2, 87, 69],
	[4, 69, 43, 1, 70, 44],
	[6, 43, 19, 2, 44, 20],
	[6, 43, 15, 2, 44, 16],

	// 11
	[4, 101, 81],
	[1, 80, 50, 4, 81, 51],
	[4, 50, 22, 4, 51, 23],
	[3, 36, 12, 8, 37, 13],

	// 12
	[2, 116, 92, 2, 117, 93],
	[6, 58, 36, 2, 59, 37],
	[4, 46, 20, 6, 47, 21],
	[7, 42, 14, 4, 43, 15],

	// 13
	[4, 133, 107],
	[8, 59, 37, 1, 60, 38],
	[8, 44, 20, 4, 45, 21],
	[12, 33, 11, 4, 34, 12],

	// 14
	[3, 145, 115, 1, 146, 116],
	[4, 64, 40, 5, 65, 41],
	[11, 36, 16, 5, 37, 17],
	[11, 36, 12, 5, 37, 13],

	// 15
	[5, 109, 87, 1, 110, 88],
	[5, 65, 41, 5, 66, 42],
	[5, 54, 24, 7, 55, 25],
	[11, 36, 12],

	// 16
	[5, 122, 98, 1, 123, 99],
	[7, 73, 45, 3, 74, 46],
	[15, 43, 19, 2, 44, 20],
	[3, 45, 15, 13, 46, 16],

	// 17
	[1, 135, 107, 5, 136, 108],
	[10, 74, 46, 1, 75, 47],
	[1, 50, 22, 15, 51, 23],
	[2, 42, 14, 17, 43, 15],

	// 18
	[5, 150, 120, 1, 151, 121],
	[9, 69, 43, 4, 70, 44],
	[17, 50, 22, 1, 51, 23],
	[2, 42, 14, 19, 43, 15],

	// 19
	[3, 141, 113, 4, 142, 114],
	[3, 70, 44, 11, 71, 45],
	[17, 47, 21, 4, 48, 22],
	[9, 39, 13, 16, 40, 14],

	// 20
	[3, 135, 107, 5, 136, 108],
	[3, 67, 41, 13, 68, 42],
	[15, 54, 24, 5, 55, 25],
	[15, 43, 15, 10, 44, 16],

	// 21
	[4, 144, 116, 4, 145, 117],
	[17, 68, 42],
	[17, 50, 22, 6, 51, 23],
	[19, 46, 16, 6, 47, 17],

	// 22
	[2, 139, 111, 7, 140, 112],
	[17, 74, 46],
	[7, 54, 24, 16, 55, 25],
	[34, 37, 13],

	// 23
	[4, 151, 121, 5, 152, 122],
	[4, 75, 47, 14, 76, 48],
	[11, 54, 24, 14, 55, 25],
	[16, 45, 15, 14, 46, 16],

	// 24
	[6, 147, 117, 4, 148, 118],
	[6, 73, 45, 14, 74, 46],
	[11, 54, 24, 16, 55, 25],
	[30, 46, 16, 2, 47, 17],

	// 25
	[8, 132, 106, 4, 133, 107],
	[8, 75, 47, 13, 76, 48],
	[7, 54, 24, 22, 55, 25],
	[22, 45, 15, 13, 46, 16],

	// 26
	[10, 142, 114, 2, 143, 115],
	[19, 74, 46, 4, 75, 47],
	[28, 50, 22, 6, 51, 23],
	[33, 46, 16, 4, 47, 17],

	// 27
	[8, 152, 122, 4, 153, 123],
	[22, 73, 45, 3, 74, 46],
	[8, 53, 23, 26, 54, 24],
	[12, 45, 15, 28, 46, 16],

	// 28
	[3, 147, 117, 10, 148, 118],
	[3, 73, 45, 23, 74, 46],
	[4, 54, 24, 31, 55, 25],
	[11, 45, 15, 31, 46, 16],

	// 29
	[7, 146, 116, 7, 147, 117],
	[21, 73, 45, 7, 74, 46],
	[1, 53, 23, 37, 54, 24],
	[19, 45, 15, 26, 46, 16],

	// 30
	[5, 145, 115, 10, 146, 116],
	[19, 75, 47, 10, 76, 48],
	[15, 54, 24, 25, 55, 25],
	[23, 45, 15, 25, 46, 16],

	// 31
	[13, 145, 115, 3, 146, 116],
	[2, 74, 46, 29, 75, 47],
	[42, 54, 24, 1, 55, 25],
	[23, 45, 15, 28, 46, 16],

	// 32
	[17, 145, 115],
	[10, 74, 46, 23, 75, 47],
	[10, 54, 24, 35, 55, 25],
	[19, 45, 15, 35, 46, 16],

	// 33
	[17, 145, 115, 1, 146, 116],
	[14, 74, 46, 21, 75, 47],
	[29, 54, 24, 19, 55, 25],
	[11, 45, 15, 46, 46, 16],

	// 34
	[13, 145, 115, 6, 146, 116],
	[14, 74, 46, 23, 75, 47],
	[44, 54, 24, 7, 55, 25],
	[59, 46, 16, 1, 47, 17],

	// 35
	[12, 151, 121, 7, 152, 122],
	[12, 75, 47, 26, 76, 48],
	[39, 54, 24, 14, 55, 25],
	[22, 45, 15, 41, 46, 16],

	// 36
	[6, 151, 121, 14, 152, 122],
	[6, 75, 47, 34, 76, 48],
	[46, 54, 24, 10, 55, 25],
	[2, 45, 15, 64, 46, 16],

	// 37
	[17, 152, 122, 4, 153, 123],
	[29, 74, 46, 14, 75, 47],
	[49, 54, 24, 10, 55, 25],
	[24, 45, 15, 46, 46, 16],

	// 38
	[4, 152, 122, 18, 153, 123],
	[13, 74, 46, 32, 75, 47],
	[48, 54, 24, 14, 55, 25],
	[42, 45, 15, 32, 46, 16],

	// 39
	[20, 147, 117, 4, 148, 118],
	[40, 75, 47, 7, 76, 48],
	[43, 54, 24, 22, 55, 25],
	[10, 45, 15, 67, 46, 16],

	// 40
	[19, 148, 118, 6, 149, 119],
	[18, 75, 47, 31, 76, 48],
	[34, 54, 24, 34, 55, 25],
	[20, 45, 15, 61, 46, 16]
];

QRRSBlock.getRSBlocks = function(typeNumber, errorCorrectLevel) {

	var rsBlock = QRRSBlock.getRsBlockTable(typeNumber, errorCorrectLevel);

	if (rsBlock === undefined) {
		throw new Error("bad rs block @ typeNumber:" + typeNumber + "/errorCorrectLevel:" + errorCorrectLevel);
	}

	var length = rsBlock.length / 3;

	var list = [];

	for (var i = 0; i < length; i++) {

		var count = rsBlock[i * 3 + 0];
		var totalCount = rsBlock[i * 3 + 1];
		var dataCount  = rsBlock[i * 3 + 2];

		for (var j = 0; j < count; j++) {
			list.push(new QRRSBlock(totalCount, dataCount) );
		}
	}

	return list;
};

QRRSBlock.getRsBlockTable = function(typeNumber, errorCorrectLevel) {

	switch(errorCorrectLevel) {
	case QRErrorCorrectLevel.L :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
	case QRErrorCorrectLevel.M :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
	case QRErrorCorrectLevel.Q :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
	case QRErrorCorrectLevel.H :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
	default :
		return undefined;
	}
};

module.exports = QRRSBlock;

},
"./QRUtil": function(module, require) {
var QRMode = require('./QRMode');
var QRPolynomial = require('./QRPolynomial');
var QRMath = require('./QRMath');
var QRMaskPattern = require('./QRMaskPattern');

var QRUtil = {

    PATTERN_POSITION_TABLE : [
        [],
        [6, 18],
        [6, 22],
        [6, 26],
        [6, 30],
        [6, 34],
        [6, 22, 38],
        [6, 24, 42],
        [6, 26, 46],
        [6, 28, 50],
        [6, 30, 54],
        [6, 32, 58],
        [6, 34, 62],
        [6, 26, 46, 66],
        [6, 26, 48, 70],
        [6, 26, 50, 74],
        [6, 30, 54, 78],
        [6, 30, 56, 82],
        [6, 30, 58, 86],
        [6, 34, 62, 90],
        [6, 28, 50, 72, 94],
        [6, 26, 50, 74, 98],
        [6, 30, 54, 78, 102],
        [6, 28, 54, 80, 106],
        [6, 32, 58, 84, 110],
        [6, 30, 58, 86, 114],
        [6, 34, 62, 90, 118],
        [6, 26, 50, 74, 98, 122],
        [6, 30, 54, 78, 102, 126],
        [6, 26, 52, 78, 104, 130],
        [6, 30, 56, 82, 108, 134],
        [6, 34, 60, 86, 112, 138],
        [6, 30, 58, 86, 114, 142],
        [6, 34, 62, 90, 118, 146],
        [6, 30, 54, 78, 102, 126, 150],
        [6, 24, 50, 76, 102, 128, 154],
        [6, 28, 54, 80, 106, 132, 158],
        [6, 32, 58, 84, 110, 136, 162],
        [6, 26, 54, 82, 110, 138, 166],
        [6, 30, 58, 86, 114, 142, 170]
    ],

    G15 : (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0),
    G18 : (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0),
    G15_MASK : (1 << 14) | (1 << 12) | (1 << 10)    | (1 << 4) | (1 << 1),

    getBCHTypeInfo : function(data) {
        var d = data << 10;
        while (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G15) >= 0) {
            d ^= (QRUtil.G15 << (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G15) ) );
        }
        return ( (data << 10) | d) ^ QRUtil.G15_MASK;
    },

    getBCHTypeNumber : function(data) {
        var d = data << 12;
        while (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G18) >= 0) {
            d ^= (QRUtil.G18 << (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G18) ) );
        }
        return (data << 12) | d;
    },

    getBCHDigit : function(data) {

        var digit = 0;

        while (data !== 0) {
            digit++;
            data >>>= 1;
        }

        return digit;
    },

    getPatternPosition : function(typeNumber) {
        return QRUtil.PATTERN_POSITION_TABLE[typeNumber - 1];
    },

    getMask : function(maskPattern, i, j) {

        switch (maskPattern) {

        case QRMaskPattern.PATTERN000 : return (i + j) % 2 === 0;
        case QRMaskPattern.PATTERN001 : return i % 2 === 0;
        case QRMaskPattern.PATTERN010 : return j % 3 === 0;
        case QRMaskPattern.PATTERN011 : return (i + j) % 3 === 0;
        case QRMaskPattern.PATTERN100 : return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 === 0;
        case QRMaskPattern.PATTERN101 : return (i * j) % 2 + (i * j) % 3 === 0;
        case QRMaskPattern.PATTERN110 : return ( (i * j) % 2 + (i * j) % 3) % 2 === 0;
        case QRMaskPattern.PATTERN111 : return ( (i * j) % 3 + (i + j) % 2) % 2 === 0;

        default :
            throw new Error("bad maskPattern:" + maskPattern);
        }
    },

    getErrorCorrectPolynomial : function(errorCorrectLength) {

        var a = new QRPolynomial([1], 0);

        for (var i = 0; i < errorCorrectLength; i++) {
            a = a.multiply(new QRPolynomial([1, QRMath.gexp(i)], 0) );
        }

        return a;
    },

    getLengthInBits : function(mode, type) {

        if (1 <= type && type < 10) {

            // 1 - 9

            switch(mode) {
            case QRMode.MODE_NUMBER     : return 10;
            case QRMode.MODE_ALPHA_NUM  : return 9;
            case QRMode.MODE_8BIT_BYTE  : return 8;
            case QRMode.MODE_KANJI      : return 8;
            default :
                throw new Error("mode:" + mode);
            }

        } else if (type < 27) {

            // 10 - 26

            switch(mode) {
            case QRMode.MODE_NUMBER     : return 12;
            case QRMode.MODE_ALPHA_NUM  : return 11;
            case QRMode.MODE_8BIT_BYTE  : return 16;
            case QRMode.MODE_KANJI      : return 10;
            default :
                throw new Error("mode:" + mode);
            }

        } else if (type < 41) {

            // 27 - 40

            switch(mode) {
            case QRMode.MODE_NUMBER     : return 14;
            case QRMode.MODE_ALPHA_NUM  : return 13;
            case QRMode.MODE_8BIT_BYTE  : return 16;
            case QRMode.MODE_KANJI      : return 12;
            default :
                throw new Error("mode:" + mode);
            }

        } else {
            throw new Error("type:" + type);
        }
    },

    getLostPoint : function(qrCode) {

        var moduleCount = qrCode.getModuleCount();
        var lostPoint = 0;
        var row = 0;
        var col = 0;


        // LEVEL1

        for (row = 0; row < moduleCount; row++) {

            for (col = 0; col < moduleCount; col++) {

                var sameCount = 0;
                var dark = qrCode.isDark(row, col);

                for (var r = -1; r <= 1; r++) {

                    if (row + r < 0 || moduleCount <= row + r) {
                        continue;
                    }

                    for (var c = -1; c <= 1; c++) {

                        if (col + c < 0 || moduleCount <= col + c) {
                            continue;
                        }

                        if (r === 0 && c === 0) {
                            continue;
                        }

                        if (dark === qrCode.isDark(row + r, col + c) ) {
                            sameCount++;
                        }
                    }
                }

                if (sameCount > 5) {
                    lostPoint += (3 + sameCount - 5);
                }
            }
        }

        // LEVEL2

        for (row = 0; row < moduleCount - 1; row++) {
            for (col = 0; col < moduleCount - 1; col++) {
                var count = 0;
                if (qrCode.isDark(row,     col    ) ) count++;
                if (qrCode.isDark(row + 1, col    ) ) count++;
                if (qrCode.isDark(row,     col + 1) ) count++;
                if (qrCode.isDark(row + 1, col + 1) ) count++;
                if (count === 0 || count === 4) {
                    lostPoint += 3;
                }
            }
        }

        // LEVEL3

        for (row = 0; row < moduleCount; row++) {
            for (col = 0; col < moduleCount - 6; col++) {
                if (qrCode.isDark(row, col) &&
                        !qrCode.isDark(row, col + 1) &&
                         qrCode.isDark(row, col + 2) &&
                         qrCode.isDark(row, col + 3) &&
                         qrCode.isDark(row, col + 4) &&
                        !qrCode.isDark(row, col + 5) &&
                         qrCode.isDark(row, col + 6) ) {
                    lostPoint += 40;
                }
            }
        }

        for (col = 0; col < moduleCount; col++) {
            for (row = 0; row < moduleCount - 6; row++) {
                if (qrCode.isDark(row, col) &&
                        !qrCode.isDark(row + 1, col) &&
                         qrCode.isDark(row + 2, col) &&
                         qrCode.isDark(row + 3, col) &&
                         qrCode.isDark(row + 4, col) &&
                        !qrCode.isDark(row + 5, col) &&
                         qrCode.isDark(row + 6, col) ) {
                    lostPoint += 40;
                }
            }
        }

        // LEVEL4

        var darkCount = 0;

        for (col = 0; col < moduleCount; col++) {
            for (row = 0; row < moduleCount; row++) {
                if (qrCode.isDark(row, col) ) {
                    darkCount++;
                }
            }
        }

        var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
        lostPoint += ratio * 10;

        return lostPoint;
    }

};

module.exports = QRUtil;

},
"./index": function(module, require) {
//---------------------------------------------------------------------
// QRCode for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//   http://www.opensource.org/licenses/mit-license.php
//
// The word "QR Code" is registered trademark of
// DENSO WAVE INCORPORATED
//   http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------
// Modified to work in node for this project (and some refactoring)
//---------------------------------------------------------------------

var QR8bitByte = require('./QR8bitByte');
var QRUtil = require('./QRUtil');
var QRPolynomial = require('./QRPolynomial');
var QRRSBlock = require('./QRRSBlock');
var QRBitBuffer = require('./QRBitBuffer');

function QRCode(typeNumber, errorCorrectLevel) {
	this.typeNumber = typeNumber;
	this.errorCorrectLevel = errorCorrectLevel;
	this.modules = null;
	this.moduleCount = 0;
	this.dataCache = null;
	this.dataList = [];
}

QRCode.prototype = {

	addData : function(data) {
		var newData = new QR8bitByte(data);
		this.dataList.push(newData);
		this.dataCache = null;
	},

	isDark : function(row, col) {
		if (row < 0 || this.moduleCount <= row || col < 0 || this.moduleCount <= col) {
			throw new Error(row + "," + col);
		}
		return this.modules[row][col];
	},

	getModuleCount : function() {
		return this.moduleCount;
	},

	make : function() {
		// Calculate automatically typeNumber if provided is < 1
		if (this.typeNumber < 1 ){
			var typeNumber = 1;
			for (typeNumber = 1; typeNumber < 40; typeNumber++) {
				var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, this.errorCorrectLevel);

				var buffer = new QRBitBuffer();
				var totalDataCount = 0;
				for (var i = 0; i < rsBlocks.length; i++) {
					totalDataCount += rsBlocks[i].dataCount;
				}

				for (var x = 0; x < this.dataList.length; x++) {
					var data = this.dataList[x];
					buffer.put(data.mode, 4);
					buffer.put(data.getLength(), QRUtil.getLengthInBits(data.mode, typeNumber) );
					data.write(buffer);
				}
				if (buffer.getLengthInBits() <= totalDataCount * 8)
					break;
			}
			this.typeNumber = typeNumber;
		}
		this.makeImpl(false, this.getBestMaskPattern() );
	},

	makeImpl : function(test, maskPattern) {

		this.moduleCount = this.typeNumber * 4 + 17;
		this.modules = new Array(this.moduleCount);

		for (var row = 0; row < this.moduleCount; row++) {

			this.modules[row] = new Array(this.moduleCount);

			for (var col = 0; col < this.moduleCount; col++) {
				this.modules[row][col] = null;//(col + row) % 3;
			}
		}

		this.setupPositionProbePattern(0, 0);
		this.setupPositionProbePattern(this.moduleCount - 7, 0);
		this.setupPositionProbePattern(0, this.moduleCount - 7);
		this.setupPositionAdjustPattern();
		this.setupTimingPattern();
		this.setupTypeInfo(test, maskPattern);

		if (this.typeNumber >= 7) {
			this.setupTypeNumber(test);
		}

		if (this.dataCache === null) {
			this.dataCache = QRCode.createData(this.typeNumber, this.errorCorrectLevel, this.dataList);
		}

		this.mapData(this.dataCache, maskPattern);
	},

	setupPositionProbePattern : function(row, col)  {

		for (var r = -1; r <= 7; r++) {

			if (row + r <= -1 || this.moduleCount <= row + r) continue;

			for (var c = -1; c <= 7; c++) {

				if (col + c <= -1 || this.moduleCount <= col + c) continue;

				if ( (0 <= r && r <= 6 && (c === 0 || c === 6) ) ||
                     (0 <= c && c <= 6 && (r === 0 || r === 6) ) ||
                     (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
					this.modules[row + r][col + c] = true;
				} else {
					this.modules[row + r][col + c] = false;
				}
			}
		}
	},

	getBestMaskPattern : function() {

		var minLostPoint = 0;
		var pattern = 0;

		for (var i = 0; i < 8; i++) {

			this.makeImpl(true, i);

			var lostPoint = QRUtil.getLostPoint(this);

			if (i === 0 || minLostPoint >  lostPoint) {
				minLostPoint = lostPoint;
				pattern = i;
			}
		}

		return pattern;
	},

	createMovieClip : function(target_mc, instance_name, depth) {

		var qr_mc = target_mc.createEmptyMovieClip(instance_name, depth);
		var cs = 1;

		this.make();

		for (var row = 0; row < this.modules.length; row++) {

			var y = row * cs;

			for (var col = 0; col < this.modules[row].length; col++) {

				var x = col * cs;
				var dark = this.modules[row][col];

				if (dark) {
					qr_mc.beginFill(0, 100);
					qr_mc.moveTo(x, y);
					qr_mc.lineTo(x + cs, y);
					qr_mc.lineTo(x + cs, y + cs);
					qr_mc.lineTo(x, y + cs);
					qr_mc.endFill();
				}
			}
		}

		return qr_mc;
	},

	setupTimingPattern : function() {

		for (var r = 8; r < this.moduleCount - 8; r++) {
			if (this.modules[r][6] !== null) {
				continue;
			}
			this.modules[r][6] = (r % 2 === 0);
		}

		for (var c = 8; c < this.moduleCount - 8; c++) {
			if (this.modules[6][c] !== null) {
				continue;
			}
			this.modules[6][c] = (c % 2 === 0);
		}
	},

	setupPositionAdjustPattern : function() {

		var pos = QRUtil.getPatternPosition(this.typeNumber);

		for (var i = 0; i < pos.length; i++) {

			for (var j = 0; j < pos.length; j++) {

				var row = pos[i];
				var col = pos[j];

				if (this.modules[row][col] !== null) {
					continue;
				}

				for (var r = -2; r <= 2; r++) {

					for (var c = -2; c <= 2; c++) {

						if (Math.abs(r) === 2 ||
                            Math.abs(c) === 2 ||
                            (r === 0 && c === 0) ) {
							this.modules[row + r][col + c] = true;
						} else {
							this.modules[row + r][col + c] = false;
						}
					}
				}
			}
		}
	},

	setupTypeNumber : function(test) {

		var bits = QRUtil.getBCHTypeNumber(this.typeNumber);
        var mod;

		for (var i = 0; i < 18; i++) {
			mod = (!test && ( (bits >> i) & 1) === 1);
			this.modules[Math.floor(i / 3)][i % 3 + this.moduleCount - 8 - 3] = mod;
		}

		for (var x = 0; x < 18; x++) {
			mod = (!test && ( (bits >> x) & 1) === 1);
			this.modules[x % 3 + this.moduleCount - 8 - 3][Math.floor(x / 3)] = mod;
		}
	},

	setupTypeInfo : function(test, maskPattern) {

		var data = (this.errorCorrectLevel << 3) | maskPattern;
		var bits = QRUtil.getBCHTypeInfo(data);
        var mod;

		// vertical
		for (var v = 0; v < 15; v++) {

			mod = (!test && ( (bits >> v) & 1) === 1);

			if (v < 6) {
				this.modules[v][8] = mod;
			} else if (v < 8) {
				this.modules[v + 1][8] = mod;
			} else {
				this.modules[this.moduleCount - 15 + v][8] = mod;
			}
		}

		// horizontal
		for (var h = 0; h < 15; h++) {

			mod = (!test && ( (bits >> h) & 1) === 1);

			if (h < 8) {
				this.modules[8][this.moduleCount - h - 1] = mod;
			} else if (h < 9) {
				this.modules[8][15 - h - 1 + 1] = mod;
			} else {
				this.modules[8][15 - h - 1] = mod;
			}
		}

		// fixed module
		this.modules[this.moduleCount - 8][8] = (!test);

	},

	mapData : function(data, maskPattern) {

		var inc = -1;
		var row = this.moduleCount - 1;
		var bitIndex = 7;
		var byteIndex = 0;

		for (var col = this.moduleCount - 1; col > 0; col -= 2) {

			if (col === 6) col--;

			while (true) {

				for (var c = 0; c < 2; c++) {

					if (this.modules[row][col - c] === null) {

						var dark = false;

						if (byteIndex < data.length) {
							dark = ( ( (data[byteIndex] >>> bitIndex) & 1) === 1);
						}

						var mask = QRUtil.getMask(maskPattern, row, col - c);

						if (mask) {
							dark = !dark;
						}

						this.modules[row][col - c] = dark;
						bitIndex--;

						if (bitIndex === -1) {
							byteIndex++;
							bitIndex = 7;
						}
					}
				}

				row += inc;

				if (row < 0 || this.moduleCount <= row) {
					row -= inc;
					inc = -inc;
					break;
				}
			}
		}

	}

};

QRCode.PAD0 = 0xEC;
QRCode.PAD1 = 0x11;

QRCode.createData = function(typeNumber, errorCorrectLevel, dataList) {

	var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectLevel);

	var buffer = new QRBitBuffer();

	for (var i = 0; i < dataList.length; i++) {
		var data = dataList[i];
		buffer.put(data.mode, 4);
		buffer.put(data.getLength(), QRUtil.getLengthInBits(data.mode, typeNumber) );
		data.write(buffer);
	}

	// calc num max data.
	var totalDataCount = 0;
	for (var x = 0; x < rsBlocks.length; x++) {
		totalDataCount += rsBlocks[x].dataCount;
	}

	if (buffer.getLengthInBits() > totalDataCount * 8) {
		throw new Error("code length overflow. (" +
            buffer.getLengthInBits() +
            ">" +
            totalDataCount * 8 +
            ")");
	}

	// end code
	if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
		buffer.put(0, 4);
	}

	// padding
	while (buffer.getLengthInBits() % 8 !== 0) {
		buffer.putBit(false);
	}

	// padding
	while (true) {

		if (buffer.getLengthInBits() >= totalDataCount * 8) {
			break;
		}
		buffer.put(QRCode.PAD0, 8);

		if (buffer.getLengthInBits() >= totalDataCount * 8) {
			break;
		}
		buffer.put(QRCode.PAD1, 8);
	}

	return QRCode.createBytes(buffer, rsBlocks);
};

QRCode.createBytes = function(buffer, rsBlocks) {

	var offset = 0;

	var maxDcCount = 0;
	var maxEcCount = 0;

	var dcdata = new Array(rsBlocks.length);
	var ecdata = new Array(rsBlocks.length);

	for (var r = 0; r < rsBlocks.length; r++) {

		var dcCount = rsBlocks[r].dataCount;
		var ecCount = rsBlocks[r].totalCount - dcCount;

		maxDcCount = Math.max(maxDcCount, dcCount);
		maxEcCount = Math.max(maxEcCount, ecCount);

		dcdata[r] = new Array(dcCount);

		for (var i = 0; i < dcdata[r].length; i++) {
			dcdata[r][i] = 0xff & buffer.buffer[i + offset];
		}
		offset += dcCount;

		var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
		var rawPoly = new QRPolynomial(dcdata[r], rsPoly.getLength() - 1);

		var modPoly = rawPoly.mod(rsPoly);
		ecdata[r] = new Array(rsPoly.getLength() - 1);
		for (var x = 0; x < ecdata[r].length; x++) {
            var modIndex = x + modPoly.getLength() - ecdata[r].length;
			ecdata[r][x] = (modIndex >= 0)? modPoly.get(modIndex) : 0;
		}

	}

	var totalCodeCount = 0;
	for (var y = 0; y < rsBlocks.length; y++) {
		totalCodeCount += rsBlocks[y].totalCount;
	}

	var data = new Array(totalCodeCount);
	var index = 0;

	for (var z = 0; z < maxDcCount; z++) {
		for (var s = 0; s < rsBlocks.length; s++) {
			if (z < dcdata[s].length) {
				data[index++] = dcdata[s][z];
			}
		}
	}

	for (var xx = 0; xx < maxEcCount; xx++) {
		for (var t = 0; t < rsBlocks.length; t++) {
			if (xx < ecdata[t].length) {
				data[index++] = ecdata[t][xx];
			}
		}
	}

	return data;

};

module.exports = QRCode;

}
  };
  const cache = new Map();
  function requireModule(id) {
    if (cache.has(id)) return cache.get(id).exports;
    const module = {exports: {}};
    cache.set(id, module);
    modules[id](module, requireModule);
    return module.exports;
  }
  const QRCode = requireModule('./index');
  const level = requireModule('./QRErrorCorrectLevel').L;
  return (canvas, link) => {
    const qr = new QRCode(-1, level);
    qr.addData(link);
    qr.make();
    const size = qr.getModuleCount();
    const quietZone = 4;
    const scale = 5;
    canvas.width = canvas.height = (size + quietZone * 2) * scale;
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#000';
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        if (qr.isDark(row, col)) {
          context.fillRect((col + quietZone) * scale, (row + quietZone) * scale, scale, scale);
        }
      }
    }
  };
})();
(() => {
  const device = sessionStorage.getItem('tv-studio-device') || crypto.randomUUID();
  sessionStorage.setItem('tv-studio-device',device);
  let activeAudio;
  const $ = id => document.getElementById(id);
  const request = async (action, data = {}) => {
    const response = await fetch(action==='confirm'?'/api/studio-confirm':'/api/studio-distant', {
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,device,...data})
    });
    const result = await response.json();
    if (!response.ok) throw Object.assign(Error(result.error || 'Régie indisponible.'),{status:response.status});
    return result;
  };
  function button(label, run) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = 'pill';
    element.textContent = label;
    element.onclick = async () => {
      element.disabled = true;
      try { await run(); }
      catch (error) { message(error.message); }
      finally { element.disabled = false; }
    };
    return element;
  }
  function message(value) {
    const target = $('studio-status') || $('studio-live-status');
    if (target) target.textContent = value;
  }
  function select(options, selected) {
    const element = document.createElement('select');
    for (const [value,label] of options) element.add(new Option(label,value));
    element.value = selected;
    return element;
  }
  function field(label, control) {
    const element = document.createElement('label');
    element.append(label+' ',control);
    return element;
  }
  function video() {
    const element = document.createElement('video');
    element.autoplay = element.playsInline = element.muted = true;
    return element;
  }
  function poll(run, milliseconds = 2500) {
    let stopped = false;
    let timer;
    const tick = async () => {
      try { await run(); }
      catch (error) { if (!stopped) message(error.message); }
      if (!stopped) timer = setTimeout(tick,milliseconds);
    };
    void tick();
    return () => { stopped=true; clearTimeout(timer); };
  }
  function receiver(target,onVideo,audio=false) {
    const room = new LivekitClient.Room();
    const sound = document.createElement('audio');
    sound.autoplay = true;
    room.on(LivekitClient.RoomEvent.TrackSubscribed, (track,_,participant) => {
      if (participant.identity!=='camera') return;
      if (track.kind==='video') {
        track.attach(target);
        onVideo(true);
      } else if (audio) track.attach(sound);
    });
    room.on(LivekitClient.RoomEvent.TrackUnsubscribed, track => {
      track.detach();
      if (track.kind==='video') onVideo(false);
    });
    room.on(LivekitClient.RoomEvent.TrackMuted, track => {
      if (track.kind==='video') onVideo(false);
    });
    room.on(LivekitClient.RoomEvent.TrackUnmuted, track => {
      if (track.kind==='video') onVideo(true);
    });
    room.on(LivekitClient.RoomEvent.Disconnected, () => onVideo(false));
    return {room,close:()=>{onVideo(false);void room.disconnect();}};
  }

  function cameraOptics(preview,changeFacing){
    const toolbar=document.createElement('div');
    toolbar.className='studio-camera-optics';
    const facing=select([['user','Avant'],['environment','Arrière']],'user');
    const zoom=document.createElement('input');
    zoom.type='range';
    const zoomLabel=field('Zoom de l’aperçu',zoom);
    const zoomValue=document.createElement('output');
    zoomLabel.append(zoomValue);
    const status=document.createElement('p');
    status.setAttribute('role','status');
    toolbar.append(field('Objectif',facing),zoomLabel,status);
    let track,side='user',nativeZoom;
    function setZoom(value){
      preview.style.setProperty('--studio-camera-zoom',String(value));
      zoomValue.textContent=' ×'+Number(value).toLocaleString('fr',{maximumFractionDigits:2});
    }
    function setTrack(current,preferred=side,hardware=true){
      track=current;
      const settings=current?.getSettings?.();
      side=settings?.facingMode==='environment'||(!settings?.facingMode&&preferred==='environment')?'environment':'user';
      facing.value=side;
      facing.disabled=zoom.disabled=!track;
      nativeZoom=hardware?current?.getCapabilities?.()?.zoom:null;
      zoomLabel.firstChild.textContent=nativeZoom?'Zoom caméra ':'Zoom de l’aperçu ';
      zoom.min=String(nativeZoom?.min??1);
      zoom.max=String(nativeZoom?.max??3);
      zoom.step=String(nativeZoom?.step||0.1);
      zoom.value=String(nativeZoom?(settings?.zoom??nativeZoom.min):1);
      setZoom(1);
      zoomValue.textContent=' ×'+Number(zoom.value).toLocaleString('fr',{maximumFractionDigits:2});
    }
    facing.onchange=async()=>{
      const requested=facing.value;
      facing.disabled=zoom.disabled=true;
      status.textContent='';
      try{
        const replacement=await changeFacing(requested,side);
        setTrack(replacement,requested);
      }catch(error){
        setTrack(track);
        status.textContent=error.message||'Cet objectif est indisponible.';
      }
    };
    zoom.oninput=()=>{
      if(!track)return;
      if(!nativeZoom)setZoom(zoom.value);
      else zoomValue.textContent=' ×'+Number(zoom.value).toLocaleString('fr',{maximumFractionDigits:2});
    };
    zoom.onchange=async()=>{
      if(!track||!nativeZoom)return;
      const source=track;
      zoom.disabled=true;
      try{
        await source.applyConstraints({advanced:[{zoom:Number(zoom.value)}]});
        if(track===source){
          zoom.value=String(source.getSettings()?.zoom??zoom.value);
          zoom.oninput();
        }
      }catch{
        if(track===source){setTrack(source,side,false);status.textContent='Zoom de l’aperçu disponible.';}
      }finally{
        if(track===source)zoom.disabled=false;
      }
    };
    setTrack(null);
    return {toolbar,setTrack};
  }

  function cameraFrame(preview){
    const frame=document.createElement('div');
    frame.className='studio-device-frame';
    frame.append(preview);
    return frame;
  }

  function localCameraPreview(){
    const panel=document.createElement('div');
    panel.className='studio-device-preview';
    const title=document.createElement('h3');
    title.textContent='Caméra de cet appareil · Aperçu local';
    const preview=video();
    const frame=cameraFrame(preview);
    frame.hidden=true;
    const status=document.createElement('p');
    status.setAttribute('role','status');
    let stream,version=0,enabled=true,owner=false,started=false,visible=false,manual=false;
    let side='user',automaticAttempt=false;
    function close(){
      version++;
      stream?.getTracks().forEach(track=>track.stop());
      stream=null;
      preview.srcObject=null;
      frame.hidden=true;
      optics.setTrack(null);
      toggle.textContent='Ouvrir ma caméra';
    }
    async function capture(next,exact){
      if(!navigator.mediaDevices?.getUserMedia)throw Error('La caméra locale est indisponible dans ce navigateur.');
      return navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:exact?{exact:next}:{ideal:next}}});
    }
    async function open(next=side,exact=false){
      const attempt=++version;
      const result=await capture(next,exact);
      if(attempt!==version){result.getTracks().forEach(track=>track.stop());return null;}
      stream?.getTracks().forEach(track=>track.stop());
      stream=result;
      const track=result.getVideoTracks()[0];
      side=track.getSettings?.().facingMode||next;
      preview.srcObject=result;
      frame.hidden=false;
      toggle.textContent='Fermer ma caméra';
      status.textContent='';
      optics.setTrack(track,side);
      return track;
    }
    const optics=cameraOptics(preview,async(next,previous)=>{
      close();
      try{
        return await open(next,true);
      }catch{
        if(enabled&&!document.hidden&&(manual||!started&&!visible))await open(previous).catch(()=>{});
        throw Error('Objectif '+(next==='environment'?'arrière':'avant')+' indisponible sur cet appareil.');
      }
    });
    const toggle=button('Ouvrir ma caméra',async()=>{
      if(stream){
        enabled=false;
        manual=false;
        close();
      }else{
        enabled=true;
        manual=true;
        try{await open();}
        catch{status.textContent='Autorise l’accès à la caméra dans ton navigateur, puis réessaie.';}
      }
    });
    function sync(){
      panel.hidden=!owner;
      const available=owner&&enabled&&!document.hidden&&(manual||!started&&!visible);
      if(!available){if(stream||automaticAttempt)close();automaticAttempt=false;return;}
      if(stream||automaticAttempt)return;
      automaticAttempt=true;
      void open().catch(()=>{
        status.textContent='Appuie sur « Ouvrir ma caméra » si l’aperçu ne démarre pas.';
      });
    }
    const stop=()=>{close();document.removeEventListener('visibilitychange',sync);};
    document.addEventListener('visibilitychange',sync);
    panel.append(title,toggle,frame,optics.toolbar,status);
    return {panel,frame,preview,stop,update(owned,live,receiving){owner=owned;started=live;visible=receiving;sync();}};
  }

  async function cameraPage(invite) {
    const output = $('studio-content');
    const preview = video();
    const frame=cameraFrame(preview);
    frame.hidden=true;
    output.append(frame);
    let room, info, state, resume, stop, cameraTrack, facing='user', pageActive=true;
    const optics=cameraOptics(preview,async(next,previous)=>{
      const capture=cameraTrack;
      if(!capture||!room?.localParticipant.isCameraEnabled)throw Error('La caméra est coupée.');
      try{await capture.restartTrack({facingMode:{exact:next}});}
      catch{
        if(cameraTrack===capture&&room?.localParticipant.isCameraEnabled)
          await capture.restartTrack({facingMode:previous}).catch(()=>{});
        throw Error('Cet objectif est indisponible.');
      }
      if(cameraTrack!==capture)return null;
      facing=next;
      return capture.mediaStreamTrack;
    });
    output.append(optics.toolbar);
    optics.toolbar.hidden=true;
    function attachCamera(publication){
      cameraTrack=publication?.track;
      cameraTrack?.attach(preview);
      optics.setTrack(cameraTrack?.mediaStreamTrack,facing);
      optics.toolbar.hidden=!cameraTrack;
    }
    const close = () => {
      stop?.();
      const active=room;
      room=null;
      void active?.disconnect();
      preview.srcObject=null;
      cameraTrack=null;
      frame.hidden=optics.toolbar.hidden=true;
      optics.setTrack(null);
    };
    addEventListener('pagehide',()=>{
      pageActive=false;
      close();
    },{once:true});
    const activate = button('Connecter cette caméra',async () => {
      if (room||!pageActive) return;
      message('Connexion de la caméra…');
      info = await request('claim',{code:invite,device});
      if(!pageActive)return;
      $('studio-title').textContent='Caméra '+info.number;
      const connection = new LivekitClient.Room();
      room = connection;
      connection.on(LivekitClient.RoomEvent.Disconnected,()=>{
        if(room!==connection)return;
        close();quit.hidden=true;resume.hidden=true;activate.hidden=false;
        message('Connexion interrompue. Reconnecte cette caméra.');
      });
      try {
        await connection.connect(info.server,info.token);
        if(room!==connection){await connection.disconnect();return;}
        state = await request('device-state',{id:info.id,number:info.number,device});
        if(room!==connection)return;
        if (state.video) {
          let publication;
          try{
            publication=await connection.localParticipant.setCameraEnabled(true);
          }catch{
            throw Error('Autorise la caméra, puis appuie sur « Connecter cette caméra » pour réessayer.');
          }
          if(room!==connection){publication?.track?.stop();return;}
          attachCamera(publication);
        }
        frame.hidden=!state.video;
        activate.hidden=true;
        quit.hidden=false;
        message('Caméra '+info.number+' connectée. Garde cette page au premier plan.');
        stop = poll(async () => {
          try {
            state = await request('device-state',{id:info.id,number:info.number,device});
          } catch(error) {
            if ([403,410].includes(error.status)) {
              close(); quit.hidden=true; resume.hidden=true;
            }
            throw error;
          }
          if (!room) return;
          if (!state.video && room.localParticipant.isCameraEnabled) await room.localParticipant.setCameraEnabled(false);
          if (!state.audio && room.localParticipant.isMicrophoneEnabled) await room.localParticipant.setMicrophoneEnabled(false);
          frame.hidden = !state.video;
          if(!state.video){cameraTrack=null;optics.toolbar.hidden=true;optics.setTrack(null);}
          resume.hidden = !state.prompt;
          resume.textContent = state.prompt==='mic'?'Autoriser mon micro':'Réactiver ma caméra';
        });
      } catch(error) { close(); throw error; }
    });
    const quit = button('Arrêter la caméra', () => {
      close();
      quit.hidden=true;
      resume.hidden=true;
      activate.hidden=false;
      message('Caméra arrêtée.');
    });
    quit.hidden=true;
    resume = button('Réactiver', async () => {
      const source = state?.prompt;
      if (!room || !source) return;
      if (source==='mic') await room.localParticipant.setMicrophoneEnabled(true);
      else attachCamera(await room.localParticipant.setCameraEnabled(true,{facingMode:facing}));
      try { await request('confirm',{id:info.id,number:info.number,device,source}); }
      catch(error) {
        if (source==='mic') await room.localParticipant.setMicrophoneEnabled(false);
        else await room.localParticipant.setCameraEnabled(false);
        throw error;
      }
      resume.hidden=true;
    });
    resume.hidden=true;
    output.prepend(activate,quit,resume);
    activate.click();
  }

  const rightsLabels = {
    preview:'Voir l’aperçu',mix:'Régie et vignette',mic:'Micro',video:'Vidéo',requests:'Demandes d’accès',devices:'Connexions',chat:'Chat'
  };
  const classifications = [['public','Tout public'],['sensitive','Contenu sensible'],['adult','18+ · régie privée']];
  const modes = [['private','Aperçu privé'],['inset','Vignette publique'],['request','Disponible sur demande']];
  const logLabels = {
    add:'Invitation créée',primary:'Caméra principale choisie',program:'Caméra mise à l’écran',
    'program-remove':'Image retirée de l’antenne',settings:'Réglages modifiés','video-cut':'Vidéo coupée',
    'mic-cut':'Micro coupé','video-ask':'Reprise vidéo demandée','mic-ask':'Reprise micro demandée',
    'device-remove':'Appareil déconnecté',decide:'Demande traitée','team-set':'Privilèges enregistrés',
    'team-remove':'Co-hôte retiré','team-claim':'Invitation acceptée','team-invite-again':'Code renouvelé','chat-delete':'Message masqué'
  };

  async function listPage() {
    const output = $('studio-content');
    const {items} = await request('list');
    for (const item of items) {
      const card=document.createElement('section');
      const title=document.createElement('h2');
      title.textContent=(item.owner?'Ma régie':'Invitation de co-hôte')+(item.live?' · direct':' · préparation');
      card.append(title);
      function enter(){location.hash='studio='+item.id;location.reload();}
      if (item.activated) card.append(button('Accéder à mon studio',enter));
      else if (item.invitation) {
        const code=document.createElement('p');
        code.textContent='Code reçu · '+item.invitation;
        const input=document.createElement('input');input.autocomplete='off';input.maxLength=12;
        card.append(code,field('Code du studio',input),button('Valider le code et accéder au studio',async()=>{
          await request('team-claim',{id:item.id,code:input.value});
          enter();
        }));
      } else {
        const note=document.createElement('p');
        note.textContent=item.claimed?'Ce studio est activé sur un autre appareil. Demande un nouveau code au créateur pour changer d’appareil.':'Le code a expiré. Le créateur peut envoyer une nouvelle invitation.';
        card.append(note);
      }
      output.append(card);
    }
    if (!items.length) message('Ouvre Préparer le live sur l’appareil qui lance le direct pour activer une régie. Invite ensuite le co-hôte depuis cette régie.');
  }

  function studioInsetPreview(){
    const overlay=document.createElement('div');
    overlay.className='studio-applied-insets';
    overlay.setAttribute('aria-label','Vignettes sur la caméra principale');
    const tiles=new Map();
    function update(frame,sources){
      for(const [number,tile] of tiles){
        if(sources.has(number))continue;
        tile.media.srcObject=null;
        tile.figure.remove();
        tiles.delete(number);
      }
      for(const [number,source] of sources){
        let tile=tiles.get(number);
        if(!tile){
          const figure=document.createElement('figure');
          const media=video();
          media.setAttribute('aria-label','Caméra '+number);
          const label=document.createElement('figcaption');
          label.textContent=String(number);
          figure.append(media,label);
          overlay.append(figure);
          tile={figure,media};
          tiles.set(number,tile);
        }
        if(tile.media.srcObject!==source)tile.media.srcObject=source;
      }
      if(frame&&overlay.parentNode!==frame)frame.append(overlay);
      overlay.hidden=!frame||tiles.size===0;
    }
    return {update,close:()=>update(null,new Map())};
  }

  function controller(id) {
    const output = $('studio-content');
    const cards = new Map();
    const ownCamera=localCameraPreview();
    const insets=studioInsetPreview();
    let state, revision, closed=false;
    const can = (scope,number) => state.owner || state.rights[scope]?.includes(0) || state.rights[scope]?.includes(number);
    const run = (action,data={})=>request(action,{id,...data});
    const refreshAction = (action,data) => async () => { await run(action,data);await refresh(); };
    const grid = document.createElement('div');
    grid.className='studio-grid';
    const queue=document.createElement('section');
    const team=document.createElement('section');
    const log=document.createElement('details');
    const chat=document.createElement('details');
    const launch=document.createElement('a');
    const launchUrl=new URL('/',location.origin);
    launchUrl.searchParams.set('studioLaunch',id);
    launch.className='studio-launch';
    launch.href=launchUrl.href;
    launch.target='_blank';
    launch.rel='noopener';
    launch.textContent='Lancer le live';
    launch.hidden=true;
    output.append(launch,grid,queue,team,chat,log);

    const cameraNumbers=[1,2,3,4];
    const stepper=document.createElement('div');
    stepper.className='studio-camera-stepper';
    stepper.setAttribute('role','group');
    stepper.setAttribute('aria-label','Gérer le nombre de caméras');
    const plus=document.createElement('button');
    const minus=document.createElement('button');
    for(const [control,symbol,label] of [[plus,'+','Ajouter une caméra'],[minus,'−','Retirer une caméra']]){
      control.type='button';
      control.textContent=symbol;
      control.setAttribute('aria-label',label);
      stepper.append(control);
    }
    let cameraChange=false, cameraOrder;
    const mainCamera=()=>state.primary||state.cameras[0]?.number||1;
    const nextCamera=()=>cameraNumbers.find(number=>can('devices',number)&&
      !(state.local&&number===1)&&!state.cameras.some(camera=>camera.number===number));
    const lastCamera=()=>[...state.cameras].sort((a,b)=>b.number-a.number)
      .find(camera=>camera.number!==mainCamera()&&!(state.local&&camera.number===1)&&can('devices',camera.number));
    async function changeCamera(action,number,extra={}){
      if(!number||cameraChange)return;
      cameraChange=true;
      updateStepper();
      try{
        await run(action,{number,...extra});
        await refresh();
        if(action==='add'){
          const added=cards.get(number);
          added?.heading.focus({preventScroll:true});
          added?.card.scrollIntoView({block:'nearest'});
        }
        message('Caméra '+number+(action==='add'?' ajoutée. Scanne son code QR.':' retirée.'));
      }catch(error){
        message(error.message);
      }finally{
        cameraChange=false;
        if(!closed)updateStepper();
      }
    }
    plus.onclick=()=>void changeCamera('add',nextCamera(),{fresh:true});
    function removeCamera(camera){
      if(!camera||cameraChange)return;
      if(!camera.connected||window.confirm('Retirer la caméra '+camera.number+' et déconnecter son appareil ?'))
        return changeCamera('device-remove',camera.number);
    }
    minus.onclick=()=>void removeCamera(lastCamera());
    function updateStepper(){
      const main=cards.get(mainCamera());
      if(main&&stepper.parentNode!==main.header)main.header.append(stepper);
      stepper.hidden=!cameraNumbers.some(number=>can('devices',number)&&!(state.local&&number===1));
      plus.disabled=cameraChange||!nextCamera();
      minus.disabled=cameraChange||!lastCamera();
    }
    function updateInsets(){
      if(closed||!state)return;
      const primary=mainCamera();
      const card=cards.get(primary);
      const ownVideo=!ownCamera.frame.hidden&&ownCamera.preview.srcObject?ownCamera.preview:null;
      const frame=card?.signal&&card.feed.srcObject?card.frame:primary===1&&ownVideo?ownCamera.frame:null;
      const sources=new Map();
      if(frame){
        for(const camera of state.cameras){
          if(camera.number===primary||camera.mode!=='inset'||camera.classification==='adult'||!camera.video||!camera.canPreview)continue;
          const item=cards.get(camera.number);
          const media=item?.signal?item.feed:state.local&&camera.number===1?ownVideo:null;
          if(media?.srcObject)sources.set(camera.number,media.srcObject);
        }
      }
      insets.update(frame,sources);
    }
    ownCamera.preview.addEventListener('loadedmetadata',updateInsets);
    ownCamera.preview.addEventListener('emptied',updateInsets);
    function updateCameraCards(){
      const primary=mainCamera();
      const numbers=[primary,...state.cameras.map(camera=>camera.number).filter(number=>number!==primary)];
      for(const [number,card] of cards){
        if(numbers.includes(number))continue;
        const stream=card.stream;
        card.stream=null;
        stream?.close();
        card.card.remove();
        cards.delete(number);
      }
      numbers.forEach(updateCard);
      const order=numbers.join(',');
      if(order!==cameraOrder){
        grid.append(...numbers.map(number=>cards.get(number).card));
        cameraOrder=order;
      }
      const card=cards.get(primary);
      if(ownCamera.panel.parentNode!==card.card)card.note.after(ownCamera.panel);
      ownCamera.update(state.owner,state.started,card.signal);
      updateInsets();
      updateStepper();
    }

    function drawCard(number) {
      const card=document.createElement('article');
      const heading=document.createElement('h2');
      heading.tabIndex=-1;
      const header=document.createElement('header');
      header.className='studio-camera-header';
      header.append(heading);
      const feed=video();
      const frame=document.createElement('div');
      frame.className='studio-card-frame';
      frame.append(feed);
      const qr=document.createElement('canvas');
      const note=document.createElement('p');
      const controls=document.createElement('div');
      frame.hidden=qr.hidden=true;
      card.append(header,frame,qr,note,controls);
      grid.append(card);
      const result={card,header,heading,frame,feed,qr,note,controls,signal:false,stream:null,last:null};
      cards.set(number,result);
      return result;
    }
    function updatePreview(item,card,number) {
      const available=()=>card.signal&&!closed&&item?.canPreview;
      const display=()=>{
        card.frame.hidden=!available();
        card.qr.hidden=available()||!card.qrCode;
      };
      if (item?.invitation && item.invitation!==card.qrCode) {
        const url=new URL('/studio-distant',location.origin);
        url.hash=new URLSearchParams({invite:item.invitation});
        studioQR(card.qr,url.href);
        card.url=url.href;
        card.qrCode=item.invitation;
      }
      if (!item || (!item.connected&&!item.invitation)) {
        card.qrCode=null;
        card.url=null;
      }
      if (!item?.connected || !item.canPreview) {
        card.stream?.close();
        card.stream=null;
      } else if (!card.stream && item.video) {
        const stream=receiver(card.feed,playing=>{card.signal=playing;display();updateInsets();});
        card.stream=stream;
        void run('preview',{number,device}).then(async token=>{
          if (closed||card.stream!==stream) return;
          await stream.room.connect(token.server,token.token);
          if(closed||card.stream!==stream) stream.close();
        }).catch(()=>{ if(card.stream===stream) card.stream=null;stream.close(); });
      }
      if (item && !item.video) card.signal=false;
      display();
    }
    function updateCard(number) {
      const camera=state.cameras.find(c=>c.number===number);
      const card=cards.get(number)||drawCard(number);
      updatePreview(camera,card,number);
      const local=state.local&&number===1;
      card.heading.textContent=(mainCamera()===number?'Caméra principale · '+number:'Caméra '+number+' · Secondaire')+
        (state.started&&state.program===number?' · À l’antenne':'');
      card.note.textContent=local?'Appareil qui lance le live · '+(card.signal?'Flux reçu':camera?.video?'En attente du flux':'Vidéo coupée'):camera?.connected
        ?(card.signal?'Flux reçu':camera.video?'En attente du flux':'Vidéo coupée')
        :camera?.invitation?'Scanne le code avec l’appareil caméra.':camera?'Invitation expirée ou en attente.':'Emplacement libre.';
      const next=JSON.stringify([camera,state.rights,state.program,state.primary]);
      if (card.last===next || card.controls.contains(document.activeElement)&&document.activeElement.matches('select,input')) return;
      card.last=next;
      const area=card.controls;
      area.replaceChildren();
      const add=(label,action,extra={})=>area.append(button(label,refreshAction(action,{number,...extra})));
      if (!camera || !local&&!camera.connected) {
        if (camera&&can('devices',number)) {
          add('Régénérer le QR','add');
          if (camera?.invitation&&card.url) area.append(button('Copier le lien',()=>navigator.clipboard.writeText(card.url)));
        }
        return;
      }
      if (state.owner&&number!==state.primary) add('Définir comme principale','primary');
      if (can('mix',number)) {
        if (camera.video&&camera.classification!=='adult') add('Mettre à l’écran','program');
        if (state.program===number) add('Retirer de l’antenne','program-remove');
      }
      if (can('mic',number)) {
        add(camera.audio?'Couper le micro':'Demander le micro',camera.audio?'mic-cut':'mic-ask');
      }
      if (can('video',number)) add(camera.video?'Couper le flux vidéo':'Demander la reprise',camera.video?'video-cut':'video-ask');
      if(!local&&number!==mainCamera()&&can('devices',number))
        area.append(button('Déconnecter',()=>removeCamera(camera)));
      if (state.owner||can('mix',number)) {
        const classification=select(classifications,camera.classification);
        const mode=select(modes,camera.mode);
        const warning=document.createElement('input');
        warning.type='checkbox';warning.checked=!!camera.warning;
        if(state.owner) area.append(field('Classification',classification),field('Lumières clignotantes',warning));
        area.append(field('Affichage',mode),button('Appliquer',async ()=>{
          await run('settings',{number,classification:classification.value,mode:mode.value,warning:warning.checked});
          await refresh();
        }));
      }
    }
    function updateQueue() {
      queue.replaceChildren();
      const pending=state.requests.filter(r=>r.status==='pending').length;
      const heading=document.createElement('h2');
      heading.textContent='Demandes d’accès'+(pending?' · '+pending+' en attente':'');
      queue.append(heading);
      for (const row of state.requests) {
        const line=document.createElement('p');
        line.textContent=row.name+' · Caméra '+row.number+' ';
        const decisions=row.status==='pending'?[['allowed','Autoriser'],['ignored','Ignorer']]:[['revoked','Retirer l’accès']];
        for (const [decision,label] of decisions) line.append(button(label,refreshAction('decide',{number:row.number,viewer:row.viewer,decision})));
        queue.append(line);
      }
    }
    function updateTeam() {
      if(!state.owner) return;
      if (!team.firstChild) {
        const heading=document.createElement('h2');heading.textContent='Équipe du direct';
        const contact=document.createElement('input');contact.placeholder='Code du contact enregistré';
        const rights=new Map();
        team.append(heading,field('Contact du co-hôte',contact));
        for (const [key,label] of Object.entries(rightsLabels)) {
          const specific=key!=='chat';
          const line=document.createElement('div');
          line.textContent=label+' ';
          const boxes=(specific?[1,2,3,4]:[0]).map(number=>{
            const checkbox=document.createElement('input');checkbox.type='checkbox';
            line.append(field(number?'Caméra '+number:'Autoriser',checkbox));
            return {number,checkbox};
          });
          rights.set(key,boxes);
          team.append(line);
        }
        team.append(button('Inviter le co-hôte ou mettre à jour ses droits',async()=>{
          const value=Object.fromEntries([...rights].map(([key,choices])=>[key,choices.filter(c=>c.checkbox.checked).map(c=>c.number)]));
          await run('team-set',{contact:contact.value.trim(),rights:value});
          await refresh();
          message('Privilèges enregistrés. Si le co-hôte doit activer un appareil, il reçoit son code dans Accéder à mon studio.');
        }));
        const summary=document.createElement('div');summary.id='studio-team-current';team.append(summary);
      }
      const current=$('studio-team-current');
      current.replaceChildren(...state.team.map(member=>{
        const line=document.createElement('p');
        const rights=JSON.parse(member.rights);
        const labels=Object.entries(rights).filter(([,numbers])=>numbers.length)
          .map(([key,numbers])=>rightsLabels[key]+(numbers.includes(0)?'':' '+numbers.join(', ')));
        line.textContent=member.name+' · '+(member.accepted?'Appareil activé':member.expires>Date.now()?'Invitation envoyée':'Code expiré')+' · '+(labels.join(' · ')||'Aucun privilège actif')+' ';
        line.append(button('Envoyer un nouveau code',refreshAction('team-invite-again',{member:member.account})),
          button('Retirer',refreshAction('team-remove',{member:member.account})));
        return line;
      }));
      const title=document.createElement('summary');title.textContent='Journal de la régie';
      log.replaceChildren(title,...state.log.map(row=>{
        const entry=document.createElement('p');
        entry.textContent=new Date(row.changed).toLocaleTimeString('fr')+' · '+row.name+' · '+(logLabels[row.action]||row.action)+
          (row.number?' · Caméra '+row.number:'');
        return entry;
      }));
    }
    async function refresh() {
      let next;
      try { next=await run('state'); }
      catch(error) { if([403,410].includes(error.status)) end();throw error; }
      if(closed) return;
      state=next;
      launch.hidden=!state.owner||!state.local||Boolean(state.live);
      updateCameraCards();
      const key=JSON.stringify([state.requests,state.team,state.log]);
      if (revision!==key) { revision=key;updateQueue();updateTeam(); }
      if (state.started && can('chat',0)) {
        const summary=document.createElement('summary');summary.textContent='Modération du chat';
        if(!chat.firstChild) chat.append(summary);
        if(chat.open) {
          const {comments}=await run('chat-list');
          chat.replaceChildren(summary,...comments.map(entry=>{
            const line=document.createElement('p');
            line.textContent=entry.body+' ';
            line.append(button('Masquer',refreshAction('chat-delete',{comment:entry.id})));
            return line;
          }));
        }
      } else { chat.open=false;chat.replaceChildren(); }
    }
    const end=()=>{
      closed=true;
      stop();
      ownCamera.stop();
      insets.close();
      for(const card of cards.values()) card.stream?.close();
      output.replaceChildren();
    };
    const stop=poll(refresh);
    addEventListener('pagehide',end,{once:true});
    message('Régie · L’image d’une caméra remplace son QR dès que le flux arrive.');
  }

  function audience(live,monitor=false) {
    const section=$('studio-audience');
    const stage=$('live-stage');
    if(!section||!stage) return ()=>{};
    const overlays=document.createElement('div');
    overlays.className='studio-overlays';
    $('live-media').after(overlays);
    const choices=document.createElement('div');
    const status=document.createElement('p');
    status.id='studio-live-status';status.setAttribute('role','status');
    section.replaceChildren(choices,status);
    const streams=new Map();
    let selected=null,closed=false,last;
    const startAudio=()=>Promise.allSettled([...streams.values()].map(item=>item.stream.room.startAudio()));
    activeAudio=startAudio;
    const clear=(key)=>{
      const item=streams.get(key);
      if(!item) return;
      streams.delete(key);
      item.stream.close();
      item.frame.remove();
    };
    function connect(id,item,key) {
      const frame=document.createElement('figure');
      const feed=video();
      const number=document.createElement('figcaption');
      number.textContent='Caméra '+item.number;
      frame.className='studio-angle '+key;
      frame.append(feed,number);
      frame.hidden=true;
      const stream=receiver(feed,playing=>{frame.hidden=!playing;},
        key==='studio-main'&&Boolean(item.audio));
      roomConnect();
      async function roomConnect() {
        streams.set(key,{number:item.number,stream,frame,audio:item.audio,warning:item.warning,classification:item.classification});
        overlays.append(frame);
        try {
          const token=await request('viewer-join',{id,number:item.number,ack:selected===item.number,monitor});
          if(closed || streams.get(key)?.stream!==stream)return;
          await stream.room.connect(token.server,token.token);
          if(closed || streams.get(key)?.stream!==stream)stream.close();
        } catch(error) { if(streams.get(key)?.stream===stream)clear(key); }
      }
    }
    const stop=poll(async ()=>{
      const data=await request('viewer-state',{live,monitor});
      if(closed) return;
      const angles=data.cameras.filter(c=>c.mode==='inset'||c.mode==='request'||c.number===data.program);
      if (!angles.some(c=>c.number===selected&&(c.mode==='inset'||c.status==='allowed'||c.number===data.program))) selected=null;
      const main=angles.find(c=>c.number===(selected??data.program));
      const visible=new Map();
      if(main) visible.set('studio-main',main);
      for(const angle of angles) if(angle.mode==='inset'&&angle.number!==main?.number) visible.set('studio-inset-'+angle.number,angle);
      for(const key of streams.keys()) {
        const item=streams.get(key);
        if(item.number!==visible.get(key)?.number || item.audio!==visible.get(key)?.audio || item.warning!==visible.get(key)?.warning ||
           item.classification!==visible.get(key)?.classification ||
           item.stream.room.state==='disconnected'&&item.tried)clear(key);
        else item.tried=true;
      }
      for (const [key,item] of visible) if(!streams.has(key)&&(!item.warning&&item.classification!=='sensitive' || selected===item.number)) connect(data.id,item,key);
      const pause=data.id&&data.program===0&&!selected;
      overlays.classList.toggle('studio-paused',Boolean(pause));
      const key=JSON.stringify([data,selected]);
      if(last===key)return;
      last=key;
      section.hidden=!data.id;
      choices.replaceChildren(button('Image principale du direct',()=>{selected=null;last=null;}));
      for (const camera of angles) {
        const allowed=camera.mode==='inset'||camera.number===data.program||camera.status==='allowed';
        const label='Caméra '+camera.number+(camera.warning?' · Lumières clignotantes':'')+(camera.classification==='sensitive'?' · Sensible':'');
        const item=button(label+(camera.status==='pending'?' · En attente':''),async()=>{
          if(allowed){selected=camera.number;last=null;return;}
          await request('viewer-request',{id:data.id,number:camera.number});
          status.textContent='Demande envoyée.';
        });
        if(!allowed&&camera.status) item.disabled=true;
        choices.append(item);
      }
    });
    return ()=>{closed=true;stop();if(activeAudio===startAudio)activeAudio=null;for(const key of streams.keys())clear(key);overlays.remove();section.hidden=true;};
  }

  function hostControls(id,cameraRoom) {
    const section=$('studio-audience');
    if(!section) return ()=>{};
    const status=document.createElement('p');
    status.id='studio-live-status';status.setAttribute('role','status');
    section.replaceChildren(status);
    section.hidden=false;
    let source,closed=false,shown;
    const stop=poll(async()=>{
      const state=await request('state',{id});
      if(closed)return;
      source=state.cameras.find(c=>state.local&&c.number===1);
      if(!source) return;
      const participant=broadcast.room?.localParticipant;
      if(!participant)return;
      if(!source.audio&&participant.isMicrophoneEnabled) {
        await participant.setMicrophoneEnabled(false);
        broadcast.microphone=false;
        document.querySelector('[data-live="microphone"]')?.setAttribute('aria-pressed','false');
      }
      if(!source.video&&cameraRoom?.localParticipant.isCameraEnabled) {
        await cameraRoom.localParticipant.setCameraEnabled(false);
        broadcast.camera=false;
        document.querySelector('[data-live="camera"]')?.setAttribute('aria-pressed','false');
      }
      if(shown===source.prompt)return;
      shown=source.prompt;
      section.querySelector('button')?.remove();
      if (source.prompt) section.append(button(source.prompt==='mic'?'Autoriser mon micro':'Réactiver ma caméra',async()=>{
        const command=source.prompt;
        const kind=command==='mic'?'microphone':'camera';
        const method=kind==='camera'?'setCameraEnabled':'setMicrophoneEnabled';
        const endpoint=kind==='camera'?cameraRoom?.localParticipant:participant;
        if(!endpoint)return;
        const publication=await endpoint[method](true);
        try { await request('confirm',{id,number:1,local:true,source:command}); }
        catch(error){ await endpoint[method](false);throw error; }
        broadcast[kind]=true;
        document.querySelector('[data-live="'+kind+'"]')?.setAttribute('aria-pressed','true');
        if(kind==='camera'&&publication?.track) {detachLiveTrack(publication.track);attachLiveTrack(publication.track,true);}
      }));
    });
    return ()=>{closed=true;stop();section.hidden=true;};
  }

  function previewStudio(initial,localTrack,program,insets){
    let closed=false;
    const shots=new Map();
    function draw(state){
      if(closed)return;
      const active=state.cameras.filter(camera=>camera.connected||(state.local&&camera.number===1));
      const primary=state.primary||1;
      for(const [number,shot] of shots)if(!active.some(camera=>camera.number===number)){
        shots.delete(number);
        shot.close();
      }
      for(const camera of active){
        const number=camera.number;
        const parent=number===primary?program:insets;
        let shot=shots.get(number);
        if(!shot){
          const frame=document.createElement('figure');
          frame.className='studio-smart-shot';
          const target=video();
          target.setAttribute('aria-label','Caméra '+number);
          const label=document.createElement('figcaption');
          label.textContent=String(number);
          frame.append(target,label);
          if(state.local&&number===1){
            localTrack.attach(target);
            shot={frame,close(){localTrack.detach(target);frame.remove();}};
          }else{
            const stream=receiver(target,show=>{target.hidden=!show;});
            target.hidden=true;
            shot={frame,close(){stream.close();frame.remove();}};
            const pending=shot;
            void request('preview',{id:state.id,number,device}).then(async token=>{
              if(closed||shots.get(number)!==pending)return;
              await stream.room.connect(token.server,token.token);
              if(closed||shots.get(number)!==pending)stream.close();
            }).catch(()=>{
              if(shots.get(number)!==pending)return;
              pending.close();
              shots.delete(number);
            });
          }
          shots.set(number,shot);
        }
        if(shot.frame.parentNode!==parent)parent.append(shot.frame);
      }
    }
    draw(initial);
    const stop=poll(async()=>draw(await request('state',{id:initial.id})));
    return ()=>{closed=true;stop();for(const shot of shots.values())shot.close();shots.clear();};
  }

  window.tvStudio={request,audience,hostControls,previewStudio,startAudio:()=>activeAudio?.()};
  if (!$('studio-content')) return;
  const params=new URLSearchParams(location.hash.slice(1));
  const invite=params.get('invite');
  const studio=params.get('studio');
  if(invite) {
    history.replaceState(null,'',location.pathname);
    void cameraPage(invite);
  } else if(studio) controller(studio);
  else void listPage().catch(error=>message(error.message));
})();
